import { defineBackend } from '@aws-amplify/backend'
import { FunctionUrlAuthType, HttpMethod } from 'aws-cdk-lib/aws-lambda'
import { githubToken } from './github-token/resource'

const backend = defineBackend({ githubToken })

const url = backend.githubToken.resources.lambda.addFunctionUrl({
  authType: FunctionUrlAuthType.NONE,
  cors: {
    allowedOrigins: [process.env.APP_ORIGIN ?? 'http://localhost:5173'],
    allowedMethods: [HttpMethod.POST],
    allowedHeaders: ['content-type'],
  },
})

backend.addOutput({ custom: { tokenUrl: url.url } })
