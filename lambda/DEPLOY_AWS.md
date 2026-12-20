# Deploying to AWS (about 45 minutes)

Use one region for everything (for example **ap-south-1, Mumbai**).

## 0. Build the Lambda package
From the project folder:

```powershell
npm install
npm run package-lambda
```

This bundles the Lambda handler and the shared solver into `lambda/dist/lambda.zip`. Nothing needs to be copied by hand.

## 1. DynamoDB
1. Console > DynamoDB > **Create table**.
2. Name: `SeatingPlans`. Partition key: `planId` (String). Capacity: on-demand.

## 2. Lambda
1. Console > Lambda > **Create function** > Author from scratch.
2. Name `shaadi-seating`, runtime **Node.js 20.x** (or newer), architecture x86_64.
3. Code > Upload from > .zip file > choose `lambda/dist/lambda.zip`.
4. Runtime settings > Handler: `index.handler`.
5. Configuration > General: timeout **30 seconds**, memory **1024 MB** (big guest lists need a little more time).
6. Configuration > Environment variables:
   - `TABLE_NAME` = `SeatingPlans`
   - `ALLOWED_ORIGIN` = your Amplify URL, for example `https://main.xxxx.amplifyapp.com` (use `*` while testing)
7. Configuration > Permissions > click the role name > Add permissions > Create inline policy > JSON:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["dynamodb:PutItem", "dynamodb:GetItem"],
    "Resource": "arn:aws:dynamodb:REGION:ACCOUNT_ID:table/SeatingPlans"
  }]
}
```
Replace REGION and ACCOUNT_ID. An "AccessDeniedException" in the logs almost always means this policy is missing or has the wrong table ARN.

8. Test tab, event: `{"requestContext":{"http":{"method":"POST"}},"rawPath":"/solve","body":"{}"}` should return statusCode 200 (an empty body solves the sample wedding).

## 3. API Gateway
1. Console > API Gateway > **Create API** > **HTTP API** > Build.
2. Integration: Lambda > `shaadi-seating`.
3. Routes: `POST /solve`, `POST /rsvp`, `GET /plan/{id}`.
4. CORS: Access-Control-Allow-Origin your Amplify URL (or `*` while testing), headers `content-type`, methods `GET, POST, OPTIONS`.
5. Stage `$default` with auto-deploy. Copy the **Invoke URL**.
6. Check: `curl -X POST <invoke-url>/solve -H "content-type: application/json" -d "{}"`

## 4. Amplify
1. Push the repo to GitHub.
2. Console > AWS Amplify > **Host web app** > GitHub > pick the repo and branch. It reads `amplify.yml`.
3. App settings > Environment variables: `VITE_API_URL` = the Invoke URL (no trailing slash).
4. Redeploy. Open the Amplify URL, press **Run solver**: the Plan tab should say "solved in AWS Lambda, saved as xxxxxxxx".
5. Reload the page: it should say it loaded your saved plan from DynamoDB.
6. Share tab: copy the link and open it on your phone. It should show the 2D chart with "Find your table".

## For the video
Show: the Amplify URL, the Lambda function page, and DynamoDB > Explore items > `SeatingPlans` with a saved plan.
