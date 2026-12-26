export const BOOKING_URL = (
  import.meta.env.VITE_BOOKING_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

export function bookingHref(serviceSlug) {
  if (!serviceSlug) return BOOKING_URL;
  return `${BOOKING_URL}/?service=${encodeURIComponent(serviceSlug)}`;
}

export const AGENCY_METRICS = [
  { label: 'Primary region', value: 'ap-south-1', note: 'Mumbai Multi-AZ' },
  { label: 'Static edge availability', value: '99.99%', note: 'S3 + CloudFront OAC' },
  { label: 'Server access policy', value: 'Zero SSH', note: 'SSM Session Manager' },
  { label: 'Handover standard', value: '100% IaC', note: 'Modular Terraform' },
];

export const PILLARS = [
  {
    index: '01',
    tag: 'Availability',
    tagTone: 'green',
    title: 'Separated blast radius across static and dynamic tiers.',
    body: 'Marketing pages, video, and portfolio media are cached on CloudFront with private S3 origins. Application outages or database maintenance never take down your public storefront, while the booking engine scales independently behind an Application Load Balancer across two availability zones.',
    spec: 'S3 + CloudFront OAC  /  ALB -> EC2 ASG (AZ-a, AZ-b)',
  },
  {
    index: '02',
    tag: 'Durability',
    tagTone: 'blue',
    title: 'Transactional state stays relational, backed up, and recoverable.',
    body: 'Heavy binaries never touch PostgreSQL. RDS runs in isolated private database subnets with automated daily snapshots, point-in-time recovery, and idempotent schema migrations verified on every fresh Terraform build.',
    spec: 'RDS PostgreSQL 16  /  7-day PITR  /  No BLOB storage',
  },
  {
    index: '03',
    tag: 'Security',
    tagTone: 'yellow',
    title: 'Private by default with chained security groups and short-lived credentials.',
    body: 'Compute instances carry no public IP and expose no port 22. Ingress flows strictly from ALB-SG to EC2-SG to RDS-SG. GitHub Actions authenticates through OIDC federation, and runtime secrets live in SSM Parameter Store as encrypted SecureStrings.',
    spec: 'ALB-SG -> EC2-SG -> RDS-SG  /  OIDC  /  SecureString',
  },
];

export const SERVICES = [
  {
    slug: 'vpc-landing-zone',
    code: 'NF-01',
    category: 'architecture',
    tierLabel: 'Foundation',
    tone: 'blue',
    name: 'Multi-AZ VPC & Landing Zone',
    durationLabel: '2 weeks',
    priceInr: 45000,
    summary:
      'Isolated AWS network foundation across two availability zones with private app/database subnets, egress control, and least-privilege IAM boundaries.',
    deliverables: [
      'VPC topology diagram and CIDR allocation plan',
      'Public, private-app, and private-DB subnets',
      'Chained security groups and NAT + free S3 Gateway Endpoint',
      'SSM Session Manager baseline with zero SSH exposure',
      'Modular Terraform handoff repository',
    ],
  },
  {
    slug: 'three-tier-ha-rollout',
    code: 'NF-02',
    category: 'reliability',
    tierLabel: 'Production',
    tone: 'green',
    name: 'Production 3-Tier HA Rollout',
    durationLabel: '3 weeks',
    priceInr: 75000,
    summary:
      'Full deployment of a containerized service behind an Application Load Balancer, Auto Scaling Group, and RDS PostgreSQL with health probes and backup policy.',
    deliverables: [
      'Multi-stage Docker image and ECR registry policy',
      'ALB TLS termination and decoupled liveness/readiness probes',
      'EC2 Auto Scaling Group with Launch Template user data',
      'RDS PostgreSQL subnet group, automated backups, and encryption',
      'Verified failover drill and incident runbook',
    ],
  },
  {
    slug: 'cicd-terraform-pipeline',
    code: 'NF-03',
    category: 'automation',
    tierLabel: 'Automation',
    tone: 'yellow',
    name: 'CI/CD & Terraform Automation',
    durationLabel: '2 weeks',
    priceInr: 55000,
    summary:
      'Keyless deployment pipelines using GitHub OIDC federation, remote Terraform state locking, automated image publishing, and SSM zero-SSH rollouts.',
    deliverables: [
      'GitHub OIDC IAM roles (zero long-lived access keys)',
      'S3 remote state bucket with encryption and locking',
      'Static site sync and CloudFront cache invalidation workflow',
      'Docker build, ECR push, and SSM rolling deployment',
      'Rollback procedure tested on staging',
    ],
  },
  {
    slug: 'observability-incident-drill',
    code: 'NF-04',
    category: 'reliability',
    tierLabel: 'Audit',
    tone: 'red',
    name: 'Observability & Recovery Audit',
    durationLabel: '10 days',
    priceInr: 35000,
    summary:
      'CloudWatch instrumentation for memory, disk, and structured JSON application logs alongside actionable alarms, SNS routing, and chaos-drill validation.',
    deliverables: [
      'CloudWatch Agent memory, disk, and log group configuration',
      'Alarms for CPU saturation, ALB 5xx rate, and unhealthy hosts',
      'SNS escalation topics and runbook linkage',
      'Four live failure simulations with post-incident reports',
      'FinOps cost-review memo and right-sizing recommendations',
    ],
  },
  {
    slug: 'architecture-review',
    code: 'NF-05',
    category: 'advisory',
    tierLabel: 'Advisory',
    tone: 'neutral',
    name: 'Cloud Architecture & FinOps Review',
    durationLabel: '5 days',
    priceInr: 18000,
    summary:
      'Focused engineering review of an existing AWS environment covering network blast radius, RDS sizing, NAT/endpoint egress costs, and security posture.',
    deliverables: [
      'Two 90-minute technical review sessions',
      'Prioritized risk register (security, availability, cost)',
      'Right-sizing table with monthly INR/USD projections',
      'Written remediation roadmap for the next 90 days',
    ],
  },
];

export const CASE_STUDIES = [
  {
    id: 'CS-01',
    client: 'Narmada Freight',
    sector: 'Logistics',
    region: 'ap-south-1',
    headline: 'Eliminated SSH bastion sprawl and cut monthly egress spend by 38%.',
    summary:
      'Moved 14 fleet-tracking services from public EC2 instances behind a single Multi-AZ VPC, replaced six interface endpoints in staging with a single-AZ NAT gateway plus free S3 gateway endpoint, and standardized host access on SSM Session Manager.',
    metrics: [
      { label: 'Public IPs on compute', value: '14 -> 0' },
      { label: 'Staging network cost', value: '-38%' },
      { label: 'Recovery time (instance kill)', value: '2m 18s' },
    ],
  },
  {
    id: 'CS-02',
    client: 'Deccan Ledger',
    sector: 'B2B Payments',
    region: 'ap-south-1',
    headline: 'Hardened webhook processing with idempotent settlement and RDS isolation.',
    summary:
      'Separated marketing traffic to S3 + CloudFront, moved transactional settlement APIs onto auto-scaled private containers, and enforced HMAC raw-body verification plus ledger-table deduplication against duplicate payment callbacks.',
    metrics: [
      { label: 'Duplicate charges', value: '0' },
      { label: 'Static offload ratio', value: '86%' },
      { label: 'DB port 5432 exposure', value: 'App-SG only' },
    ],
  },
  {
    id: 'CS-03',
    client: 'Sahyadri Health',
    sector: 'Diagnostics',
    region: 'ap-south-1',
    headline: 'Replaced manual console provisioning with repeatable Terraform modules.',
    summary:
      'Rebuilt staging and production environments as separate remote-state stacks with OIDC-driven GitHub Actions pipelines. Teams now spin up isolated test environments on demand and destroy them immediately after QA sign-off.',
    metrics: [
      { label: 'Provisioning lead time', value: '3d -> 11m' },
      { label: 'Static IAM access keys', value: '0' },
      { label: 'Idle QA compute bill', value: '-71%' },
    ],
  },
];

export const FAQS = [
  {
    q: 'Why split the marketing website and booking engine into two applications?',
    a: 'Roughly 80–90% of visitors browse portfolio media and pricing without starting a booking. Serving those assets from private S3 via CloudFront keeps heavy images and video off EC2 compute, cuts data transfer costs, lowers global latency, and isolates the marketing site if the booking API ever needs maintenance.',
  },
  {
    q: 'Why not use VPC Interface Endpoints everywhere instead of a NAT Gateway?',
    a: 'Only S3 and DynamoDB Gateway Endpoints are free. Each Interface Endpoint (ssm, ssmmessages, ec2messages, ecr.api, ecr.dkr, logs) bills hourly per AZ—across two AZs that exceeds a single-AZ NAT Gateway. For dev and small-to-medium workloads we pair one NAT Gateway with the free S3 Gateway Endpoint, and explain the HA trade-off explicitly.',
  },
  {
    q: 'How are payment webhooks kept safe from spoofing or double confirmation?',
    a: 'The booking backend mounts the webhook route with raw Buffer body parsing before JSON middleware, verifies the HMAC SHA256 header using constant-time comparison, checks that the captured amount matches the server-calculated database price, and records every event ID in an atomic PostgreSQL transaction so replays are ignored.',
  },
  {
    q: 'Do you leave infrastructure running 24/7 during discovery or demos?',
    a: 'The static site remains live 24/7 on S3 + CloudFront (~₹50/month with Route 53). The dynamic Multi-AZ booking stack is codified in separate Terraform state so clients can run it continuously in production or treat staging as an ephemeral environment created for verification and destroyed right after.',
  },
  {
    q: 'What happens to the database schema when a fresh RDS instance is created?',
    a: 'Local Docker PostgreSQL is strictly for development and never migrated into RDS as a container. On AWS, the booking container points DATABASE_URL at the managed RDS endpoint and runs idempotent SQL migrations on boot—creating tables, indexes, constraints, and initial service rows automatically.',
  },
];
