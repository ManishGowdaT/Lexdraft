# LexDraft — S3 Infrastructure Setup Request

**Purpose:** Request the AWS resources and access required to migrate LexDraft document and template file storage to Amazon S3.

**Requested environment:** Production (please provide a separate non-production/test bucket as well, if available).

## Scope

LexDraft will use S3 for private application files, including:

- generated and sealed PDF documents;
- uploaded master PDF and DOCX templates;
- template preview/masked PDF assets; and
- future document attachments or signature assets, where applicable.

All files must remain private. The backend will authorize each request before providing a short-lived download URL or streaming the file to an authenticated user.

> **Important:** Amazon S3 is object/file storage only. It does not replace the LexDraft PostgreSQL database currently configured through `DATABASE_URL`. If the goal is to leave Supabase completely, please also provision a PostgreSQL-compatible database (for example, AWS RDS PostgreSQL) and provide a separate database-migration scope.

## Requested AWS Configuration

### 1. S3 buckets

Please create private buckets in the agreed AWS Region (preferably close to the application server; for India, `ap-south-1` is normally appropriate):

| Environment | Suggested bucket name | Purpose |
| --- | --- | --- |
| Production | `lexdraft-prod-documents-<account-id>` | Real customer and production documents |
| Staging/Test | `lexdraft-staging-documents-<account-id>` | Safe integration and migration testing |

Bucket names may follow your organization’s naming convention instead. Please confirm the final names and regions.

### 2. Security configuration

For each bucket, please configure:

- **Block Public Access:** enabled for all four settings.
- **Object Ownership:** `Bucket owner enforced` (ACLs disabled).
- **Default encryption:** SSE-S3 is acceptable; SSE-KMS is preferred if company policy requires it.
- **HTTPS only:** deny non-TLS requests with a bucket policy.
- **Versioning:** enable for production if rollback/recovery of changed or deleted documents is required.
- **Server access/audit logging:** CloudTrail data events or the organization’s standard S3 access logging, if required by policy.

Do not make the bucket public and do not configure static website hosting. LexDraft will not use public object URLs.

### 3. Lifecycle / retention policy

Please confirm the business retention policy for legal documents before configuring lifecycle deletion. Suggested initial approach:

- do not automatically delete current document objects;
- if versioning is enabled, retain non-current versions for the agreed recovery period (for example, 90 days);
- archive older files only if approved by the business/legal team; and
- never use an automatic expiration rule without written approval because the application stores legal documents.

## IAM Access Required by the Backend

Please use an IAM role attached to the hosting platform where possible. If the deployment platform cannot assume an IAM role, create a dedicated programmatic IAM user for LexDraft production only.

The identity must be limited to the relevant bucket and must not have broad S3 or AWS administrator permissions.

Required actions:

- `s3:ListBucket` on the bucket ARN;
- `s3:GetObject` on objects in the bucket;
- `s3:PutObject` on objects in the bucket;
- `s3:DeleteObject` on objects in the bucket;
- `s3:HeadObject` is performed using the `s3:GetObject` permission in AWS authorization.

If SSE-KMS is used with a customer-managed key, the role/user also needs the minimum KMS permissions necessary to encrypt and decrypt using that specific key, such as `kms:Encrypt`, `kms:Decrypt`, `kms:GenerateDataKey`, and `kms:DescribeKey`.

### Example least-privilege IAM policy

Replace `REGION`, `ACCOUNT_ID`, and `BUCKET_NAME` before applying:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListLexDraftBucket",
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::BUCKET_NAME"
    },
    {
      "Sid": "ManageLexDraftObjects",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::BUCKET_NAME/*"
    }
  ]
}
```

### Optional bucket policy to enforce HTTPS

Replace `BUCKET_NAME` before applying:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::BUCKET_NAME",
        "arn:aws:s3:::BUCKET_NAME/*"
      ],
      "Condition": {
        "Bool": { "aws:SecureTransport": "false" }
      }
    }
  ]
}
```

## Information / Environment Variables Needed Back

Please provide these values by an approved secret-sharing method (password manager, cloud-secret manager, or deployment-platform secrets). Do not send secret keys through public chat, email threads without encryption, source control, or screenshots.

| Environment variable | Required | Description |
| --- | --- | --- |
| `STORAGE_DRIVER` | Yes | Set to `s3` |
| `S3_BUCKET` | Yes | Final bucket name |
| `S3_REGION` | Yes | Bucket AWS Region, for example `ap-south-1` |
| `S3_ACCESS_KEY_ID` | Only for IAM user access | Access key ID for the dedicated backend identity |
| `S3_SECRET_ACCESS_KEY` | Only for IAM user access | Secret access key for the dedicated backend identity |
| `S3_ENDPOINT` | No for AWS S3 | Leave unset for normal AWS S3; provide only for S3-compatible providers such as R2 or MinIO |
| `S3_KMS_KEY_ID` | Only if SSE-KMS is used | KMS key ARN/ID, if application-side configuration requires it |
| IAM role ARN / attachment details | Preferred | Needed instead of access keys when the hosting platform supports IAM roles |

Please also confirm:

1. AWS account/environment owner and final bucket names.
2. Region and whether the application server is in the same region.
3. Whether access is via an IAM role or access keys.
4. Whether SSE-KMS is enabled and, if so, the required KMS key details.
5. Whether bucket versioning and lifecycle retention are enabled.
6. Who will own credential rotation and the rotation schedule.
7. Whether a staging/test bucket is available before production cutover.

## CORS

No S3 CORS policy is required if LexDraft uploads and downloads through its backend, which is the intended secure design.

If the organization explicitly approves browser-direct uploads using presigned URLs in a later phase, please request CORS separately with only the production frontend origin(s), required HTTP methods, and limited headers. Do not allow `*` origins for authenticated document uploads.

## Deployment Instructions for Infrastructure Team

After the backend implementation is delivered, set the approved variables as **server-side deployment secrets**. Example:

```env
STORAGE_DRIVER=s3
S3_BUCKET=<production-bucket-name>
S3_REGION=<aws-region>
S3_ACCESS_KEY_ID=<only-if-not-using-an-iam-role>
S3_SECRET_ACCESS_KEY=<only-if-not-using-an-iam-role>
```

Do not expose any variable beginning with `S3_SECRET`, `S3_ACCESS`, or other credential values to the frontend/Vite build environment.

## Application Migration and Cutover Plan

The LexDraft engineering work will proceed as follows once the test credentials are available:

1. Verify bucket access with a harmless test object in the staging bucket.
2. Replace the current placeholder S3 implementation with the AWS SDK S3 client.
3. Implement private object keys, upload, download, existence checks, deletion, and short-lived presigned URLs.
4. Retain application authorization checks before a file can be downloaded.
5. Identify every existing asset location (local disk and database-backed template assets) and create a one-time migration tool.
6. Copy existing objects to S3 with deterministic object keys; log source, destination, size, checksum, and result.
7. Verify object counts, sizes/checksums, and a sample of PDFs/DOCX files before any cutover.
8. Test all key flows in staging: template upload, template retrieval, document generation, document preview/download, sealed PDF download, and deletion handling.
9. Deploy with `STORAGE_DRIVER=s3` while retaining the current storage as a rollback copy.
10. Monitor upload/download errors after cutover. Remove old copies only after written approval and the agreed backup-retention period.

## Out of Scope Unless Separately Approved

- Moving the PostgreSQL database from Supabase to S3 (not possible; S3 is not a relational database).
- Moving PostgreSQL from Supabase to AWS RDS/Aurora (requires separate database credentials, schema/data migration, testing, and rollback plan).
- Changing public access policy for legal documents.
- Direct browser uploads to S3 without explicit security design and approval.

## Acceptance Criteria

The infrastructure setup is ready when:

- production and, preferably, staging buckets exist and are private;
- least-privilege backend access works only for the intended bucket;
- TLS-only and encryption settings are confirmed;
- secrets/role configuration is delivered securely;
- the backend can upload, read, check, and delete a test object in staging;
- no credentials are present in source code, frontend variables, logs, or Git history; and
- production cutover is approved only after migration verification passes.
