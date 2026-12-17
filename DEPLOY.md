# 배포 가이드

IRONLOG를 GitHub에 올리고 Vercel로 배포하는 절차입니다.

## 1. 로컬에서 실행 확인

```bash
npm install
npm run build
npm run dev
```

`npm run build`가 오류 없이 끝나야 배포가 성공합니다.

## 2. GitHub 레포지토리에 올리기

```bash
git init
git add .
git commit -m "IRONLOG: 피트니스 기록 웹앱"
gh repo create ironlog --public --source=. --remote=origin --push
```

이미 레포가 있다면 `git remote add origin <레포 주소>` 후 `git push -u origin main`을 실행합니다.

## 3. Vercel 배포

1. [vercel.com](https://vercel.com)에 GitHub 계정으로 로그인합니다.
2. **Add New > Project**에서 `ironlog` 레포를 선택합니다.
3. Framework Preset이 **Next.js**로 자동 감지되는지 확인하고 **Deploy**를 누릅니다.
4. 배포가 끝나면 `https://<프로젝트명>.vercel.app` 주소가 생성됩니다.

CLI로 배포할 경우:

```bash
npx vercel login
npx vercel --prod
```

## 4. 코드 수정 후 재배포

GitHub `main` 브랜치에 push하면 Vercel이 자동으로 다시 배포합니다.

```bash
git add .
git commit -m "수정 내용 설명"
git push
```

## 5. 환경 변수

텍스트 식단 분석(AI)을 쓰려면 Vercel 프로젝트의 **Settings > Environment Variables**에 `GEMINI_API_KEY`를 추가합니다. 값을 넣은 뒤에는 **Deployments**에서 재배포해야 적용됩니다. 키가 없으면 AI 분석만 실패하고, 수동 입력은 정상 동작합니다. 모델을 바꾸려면 `GEMINI_MODEL`을 추가로 설정합니다.
