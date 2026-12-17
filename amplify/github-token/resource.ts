import { defineFunction, secret } from '@aws-amplify/backend'

export const githubToken = defineFunction({
  name: 'github-token',
  entry: './handler.ts',
  timeoutSeconds: 10,
  environment: {
    GITHUB_CLIENT_ID: process.env.VITE_GITHUB_CLIENT_ID ?? '',
    GITHUB_CLIENT_SECRET: secret('GITHUB_CLIENT_SECRET'),
    APP_ORIGIN: process.env.APP_ORIGIN ?? 'http://localhost:5173',
  },
})
