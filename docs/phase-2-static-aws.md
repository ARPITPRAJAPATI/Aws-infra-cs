# Phase 2 — Static Agency Website on AWS (Manual Console Guide)

**Goal:** Deploy `agency-website/` as a 24/7 static site on **private Amazon S3 + CloudFront (OAC) + Route 53 + ACM (`us-east-1`)** with keyless **GitHub Actions OIDC** CI/CD.

> Note: Keep **S3 Static Website Hosting OFF**. CloudFront connects via the S3 REST API endpoint using **Origin Access Control (OAC)** so the bucket stays completely private.

---

## Step 1 — Create Private S3 Bucket (`ap-south-1`)

1. Open **AWS Console → S3 → Create bucket** (Region: `ap-south-1` Mumbai).
2. Bucket name: globally unique, e.g. `kaveri-foundry-static-<your-unique-suffix>`.
3. **Block all public access:** Keep **ON** (all 4 checkboxes checked).
4. **Bucket Versioning:** Enable (allows instant rollback of a bad static deploy).
5. **Default encryption:** SSE-S3 enabled (default).
6. Click **Create bucket**.
7. Do **NOT** enable Static Website Hosting under Properties.

---

## Step 2 — Custom Domain & ACM Certificate *(Skip if using default `*.cloudfront.net` URL)*

> **Critical region rule:** CloudFront only accepts ACM certificates issued in **`us-east-1` (N. Virginia)** — even though your S3 bucket and future VPC/ALB live in `ap-south-1`.

1. Switch AWS Console region to **`us-east-1` (N. Virginia)**.
2. Open **Certificate Manager (ACM) → Request certificate → Public certificate**.
3. Domain names:
   - `yourdomain.com`
   - `www.yourdomain.com`
   *(Optional wildcard `*.yourdomain.com` also works, though we'll still issue an `ap-south-1` cert for `book.yourdomain.com` on the ALB in Phase 4.)*
4. Validation method: **DNS validation**.
5. If your DNS is in **Route 53**, click **Create records in Route 53** on the certificate detail page. (If DNS is on GoDaddy/Namecheap/Hostinger, copy the CNAME record there.)
6. Wait until status shows **Issued** before continuing to Step 3.

---

## Step 3 — Create CloudFront Distribution with OAC

1. Open **CloudFront → Create distribution**.
2. **Origin domain:** Select your S3 bucket (`<bucket>.s3.ap-south-1.amazonaws.com`).
3. **Origin access:** Choose **Origin access control settings (recommended)** → **Create new OAC** (Signing behavior: `Sign requests`).
4. **Default cache behavior:**
   - **Viewer protocol policy:** `Redirect HTTP to HTTPS`
   - **Allowed HTTP methods:** `GET, HEAD`
   - **Cache policy:** `CachingOptimized`
   - **Compress objects automatically:** `Yes`
5. **Settings:**
   - **Price class:** `Use North America, Europe, Asia, Middle East, and Africa` (or `Use all edge locations` for lowest India latency — note Mumbai/India edge locations are in Price Class 200+).
   - **Default root object:** `index.html` *(mandatory, otherwise `/` returns AccessDenied)*
   - *(If using custom domain)* **Alternate domain name (CNAME):** `yourdomain.com` and `www.yourdomain.com`
   - *(If using custom domain)* **Custom SSL certificate:** Select the **Issued** `us-east-1` certificate from Step 2.
6. **Web Application Firewall (WAF):** Choose `Do not enable security protections` to avoid WAF hourly/monthly charges during the project.
7. Click **Create distribution**.
8. **Apply the S3 Bucket Policy:**
   - Right after creation, CloudFront shows a banner: **Copy policy** → click it.
   - Go to **S3 → your bucket → Permissions → Bucket policy → Edit** → paste and save.
   - Verify the policy contains `"Service": "cloudfront.amazonaws.com"` and a `Condition` pinning `AWS:SourceArn` to **your exact CloudFront distribution ARN**.

*(Optional SPA fallback)*: Under **CloudFront → Error pages**, add custom error responses mapping `403` and `404` to `/index.html` with HTTP `200` (TTL `60s`) if you later add client-side routes to the static site.

---

## Step 4 — Route 53 Alias Records *(Skip if no custom domain)*

1. Open **Route 53 → Hosted zones → `yourdomain.com`**.
2. **Create record:**
   - Record name: leave blank (`yourdomain.com`)
   - Record type: `A`
   - Toggle **Alias** ON → Route traffic to **Alias to CloudFront distribution** → choose your distribution.
3. Repeat for **Record type: `AAAA`** (IPv6).
4. Optional: repeat for `www.yourdomain.com` (Alias A/AAAA to the same CloudFront distribution).

---

## Step 5 — GitHub OIDC Provider & Least-Privilege IAM Role

Zero long-lived `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` stored in GitHub.

### 5a. Add GitHub OIDC Identity Provider (one-time per AWS account)
1. **IAM → Identity providers → Add provider**.
2. Provider type: **OpenID Connect**.
3. Provider URL: `https://token.actions.githubusercontent.com`
4. Audience: `sts.amazonaws.com`
5. Click **Add provider**.

### 5b. Create Deploy Role (`kf-github-static-deploy-role`)
1. **IAM → Roles → Create role → Web identity**.
2. Select Identity provider `token.actions.githubusercontent.com`, Audience `sts.amazonaws.com`, Organization `ARPITPRAJAPATI`, Repository `Aws-infra-cs`, Branch `main`.
3. After creation, verify the **Trust policy** matches:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:ARPITPRAJAPATI/Aws-infra-cs:ref:refs/heads/main"
        }
      }
    }
  ]
}
```

4. Attach an inline **Permissions policy** (`kf-static-deploy-policy`) — strictly scoped to ONE bucket and ONE CloudFront distribution:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SyncStaticBucket",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:DeleteObject", "s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::<YOUR_BUCKET_NAME>",
        "arn:aws:s3:::<YOUR_BUCKET_NAME>/*"
      ]
    },
    {
      "Sid": "InvalidateDistribution",
      "Effect": "Allow",
      "Action": ["cloudfront:CreateInvalidation"],
      "Resource": "arn:aws:cloudfront::<ACCOUNT_ID>:distribution/<DISTRIBUTION_ID>"
    }
  ]
}
```

---

## Step 6 — Configure GitHub Repository Variables & Deploy

Go to **GitHub repo → Settings → Secrets and variables → Actions → Variables** and add:

| Variable | Example Value |
| :--- | :--- |
| `AWS_REGION` | `ap-south-1` |
| `S3_STATIC_BUCKET` | `kaveri-foundry-static-xxxx` |
| `CLOUDFRONT_DISTRIBUTION_ID` | `E1234567890ABC` |
| `AWS_STATIC_ROLE_ARN` | `arn:aws:iam::<ACCOUNT_ID>:role/kf-github-static-deploy-role` |
| `VITE_BOOKING_URL` | `https://book.yourdomain.com` *(or `http://localhost:3000` until Phase 4)* |

Push to `main` (or trigger **Actions → Deploy Agency Website → Run workflow**).

> Also remember to update your local **manual first upload** if you want to verify before pushing:
> ```powershell
> cd agency-website
> npm run build
> aws s3 sync dist/assets s3://<BUCKET>/assets --delete --cache-control "public, max-age=31536000, immutable"
> aws s3 sync dist s3://<BUCKET> --exclude "assets/*" --exclude "index.html" --delete --cache-control "public, max-age=3600"
> aws s3 cp dist/index.html s3://<BUCKET>/index.html --cache-control "no-cache, no-store, must-revalidate" --content-type "text/html; charset=utf-8"
> aws cloudfront create-invalidation --distribution-id <DIST_ID> --paths "/*"
> ```

---

## Step 7 — Verification Checklist (Screenshot these for Interviews)

- [ ] Direct S3 object URL (`https://<bucket>.s3.ap-south-1.amazonaws.com/index.html`) returns **`403 AccessDenied`**.
- [ ] CloudFront URL (`https://<dist>.cloudfront.net` or `https://yourdomain.com`) returns **`200 OK`** over **HTTPS**.
- [ ] HTTP URL redirects automatically to HTTPS (`301`).
- [ ] `curl -I https://<url>/media/studio-architecture.jpg` twice: first shows `X-Cache: Miss from cloudfront`, second shows **`X-Cache: Hit from cloudfront`**.
- [ ] GitHub Actions run passes using OIDC (no static AWS access keys in repo settings).
- [ ] Note down CloudFront Domain Name & Distribution ID for Phase 6 Terraform reference.

---

## Interview Talking Points (Phase 2)

1. **OAC vs OAI:** OAC is the modern replacement for legacy Origin Access Identity — supports SSE-KMS encryption, all AWS regions including newer ones, and SigV4 signed requests.
2. **Why `us-east-1` for ACM:** CloudFront is a global edge service whose control plane lives in `us-east-1`, so TLS certs attached to CloudFront must live there (ALB certs live in the regional `ap-south-1`).
3. **Cache-Control Strategy:** Content-hashed Vite files (`dist/assets/*`) are cached `immutable` for 1 year, while `index.html` uses `no-cache, no-store, must-revalidate` so new releases go live cleanly.
4. **OIDC vs Static Access Keys:** Long-lived IAM keys leak easily. GitHub OIDC exchanges a signed job JWT for short-lived STS credentials scoped strictly to `main` branch + exact bucket/distribution ARNs.
