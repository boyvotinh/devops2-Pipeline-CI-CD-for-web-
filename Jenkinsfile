// Jenkins Declarative Pipeline - Minh họa 5 stage:
// Build -> Test -> Scan -> Push Image -> Deploy (VM hoặc K8S)

pipeline {
    agent any

    options {
        timestamps()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    parameters {
        choice(
            name: 'DEPLOY_TARGET',
            choices: ['vm', 'k8s', 'both'],
            description: 'Chọn môi trường triển khai (VM Docker Compose hoặc Kubernetes)'
        )
    }

    environment {
        IMAGE_NAME = 'devops-cicd-demo'
        APP_VERSION = "1.0.${env.BUILD_NUMBER}"
        DOCKERHUB_CREDS = credentials('dockerhub-credentials') // Username + Password/Token trên Jenkins
    }

    stages {
        stage('1. Build & Lint') {
            steps {
                script {
                    env.GIT_SHA_FULL = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                    env.BUILD_TIME_UTC = sh(script: 'date -u +%Y-%m-%dT%H:%M:%SZ', returnStdout: true).trim()
                    env.IMAGE_TAG = "sha-${env.GIT_SHA_FULL}"
                }
                sh '''
                    npm ci
                    npm run lint
                    VITE_APP_VERSION="$APP_VERSION" \
                    VITE_GIT_SHA="$GIT_SHA_FULL" \
                    VITE_BUILD_TIME="$BUILD_TIME_UTC" \
                    VITE_ENVIRONMENT="production" \
                    npm run build
                '''
            }
        }

        stage('2. Unit Test') {
            steps {
                sh 'npm test'
            }
        }

        stage('3. Security Scan (Trivy)') {
            steps {
                sh '''
                    docker build \
                      --build-arg VITE_APP_VERSION="$APP_VERSION" \
                      --build-arg VITE_GIT_SHA="$GIT_SHA_FULL" \
                      --build-arg VITE_BUILD_TIME="$BUILD_TIME_UTC" \
                      --build-arg VITE_ENVIRONMENT="production" \
                      -t "${IMAGE_NAME}:scan-${BUILD_NUMBER}" .

                    trivy fs --exit-code 1 --ignore-unfixed --severity CRITICAL .
                    trivy image --exit-code 1 --ignore-unfixed --severity CRITICAL "${IMAGE_NAME}:scan-${BUILD_NUMBER}"
                '''
            }
        }

        stage('4. Push Image to Docker Hub') {
            when {
                branch 'main'
            }
            steps {
                sh '''
                    echo "$DOCKERHUB_CREDS_PSW" | docker login -u "$DOCKERHUB_CREDS_USR" --password-stdin
                    docker tag "${IMAGE_NAME}:scan-${BUILD_NUMBER}" "${DOCKERHUB_CREDS_USR}/${IMAGE_NAME}:latest"
                    docker tag "${IMAGE_NAME}:scan-${BUILD_NUMBER}" "${DOCKERHUB_CREDS_USR}/${IMAGE_NAME}:${IMAGE_TAG}"
                    docker push "${DOCKERHUB_CREDS_USR}/${IMAGE_NAME}:latest"
                    docker push "${DOCKERHUB_CREDS_USR}/${IMAGE_NAME}:${IMAGE_TAG}"
                '''
            }
        }

        stage('5. Deploy') {
            when {
                branch 'main'
            }
            parallel {
                stage('5a. Deploy to VM (Docker Compose)') {
                    when {
                        expression { params.DEPLOY_TARGET == 'vm' || params.DEPLOY_TARGET == 'both' }
                    }
                    steps {
                        withCredentials([
                            sshUserPrivateKey(credentialsId: 'vm-ssh-key', keyFileVariable: 'SSH_KEY', usernameVariable: 'VM_USER'),
                            string(credentialsId: 'vm-host', variable: 'VM_HOST')
                        ]) {
                            sh '''
                                ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "${VM_USER}@${VM_HOST}" "mkdir -p ~/devops-cicd-demo"
                                scp -i "$SSH_KEY" -o StrictHostKeyChecking=no docker-compose.yml "${VM_USER}@${VM_HOST}:~/devops-cicd-demo/docker-compose.yml"
                                ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "${VM_USER}@${VM_HOST}" "
                                    set -e
                                    cd ~/devops-cicd-demo
                                    printf 'DOCKERHUB_USERNAME=%s\nIMAGE_TAG=%s\n' '$DOCKERHUB_CREDS_USR' '$IMAGE_TAG' > .env
                                    docker compose pull
                                    docker compose up -d --remove-orphans
                                    docker image prune -f
                                    sleep 3
                                    curl -fsS http://127.0.0.1/healthz
                                "
                            '''
                        }
                    }
                }

                stage('5b. Deploy to K8S (kubectl)') {
                    when {
                        expression { params.DEPLOY_TARGET == 'k8s' || params.DEPLOY_TARGET == 'both' }
                    }
                    steps {
                        withCredentials([file(credentialsId: 'k8s-kubeconfig', variable: 'KUBECONFIG')]) {
                            sh '''
                                kubectl apply -f k8s/00-namespace.yaml
                                DOCKERHUB_USERNAME="$DOCKERHUB_CREDS_USR" envsubst < k8s/01-deployment.yaml | kubectl apply -f -
                                kubectl apply -f k8s/02-service.yaml
                                kubectl apply -f k8s/03-ingress.yaml
                                kubectl rollout status deployment/devops-cicd-demo -n devops-demo --timeout=120s
                                kubectl get pods,svc -n devops-demo
                            '''
                        }
                    }
                }
            }
        }
    }

    post {
        always {
            sh 'docker rmi "${IMAGE_NAME}:scan-${BUILD_NUMBER}" || true'
            cleanWs()
        }
    }
}
