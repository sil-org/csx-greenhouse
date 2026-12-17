# csx-greenhouse

Greenhouse: one view of what is waiting on approval across app repos.

It lists open issues, pull requests and Dependabot alerts from every repo where the
Greenhouse GitHub App is installed, using the signed-in person's own GitHub access.
It only reads. Approving happens in GitHub.

- React + Vite + Tailwind, hosted on AWS Amplify
- One Lambda function for GitHub sign-in (`amplify/github-token`)
- No database

Branches: `develop` (dev) and `main` (production).

```
npm ci
npm test
npm run dev
```

See [SETUP.md](SETUP.md) for the one-time setup.
