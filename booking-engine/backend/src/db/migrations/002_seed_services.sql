-- Seed Kaveri Foundry Service Catalog (Idempotent UPSERT on slug)

INSERT INTO services (slug, code, name, category, summary, deliverables, duration_label, tier_label, price_paise, is_active, sort_order)
VALUES
(
    'vpc-landing-zone',
    'KF-01',
    'Multi-AZ VPC & Landing Zone',
    'architecture',
    'Isolated AWS network foundation across two availability zones with private app/database subnets, egress control, and least-privilege IAM boundaries.',
    '["VPC topology diagram and CIDR plan", "Public, private-app, and private-DB subnets", "Chained security groups and NAT/S3 endpoint routing", "SSM Session Manager baseline (zero SSH)", "Modular Terraform handoff repository"]'::jsonb,
    '2 weeks',
    'Foundation',
    4500000,
    TRUE,
    1
),
(
    'three-tier-ha-rollout',
    'KF-02',
    'Production 3-Tier HA Rollout',
    'reliability',
    'Full deployment of a containerized service behind an Application Load Balancer, Auto Scaling Group, and RDS PostgreSQL with health probes and backup policy.',
    '["Multi-stage Docker image and ECR registry policy", "ALB TLS termination and decoupled liveness/readiness probes", "EC2 Auto Scaling Group with Launch Template user data", "RDS PostgreSQL subnet group, automated backups, and encryption", "Verified failover drill and incident runbook"]'::jsonb,
    '3 weeks',
    'Production',
    7500000,
    TRUE,
    2
),
(
    'cicd-terraform-pipeline',
    'KF-03',
    'CI/CD & Terraform Automation',
    'automation',
    'Keyless deployment pipelines using GitHub OIDC federation, remote Terraform state locking, automated image publishing, and SSM zero-SSH rollouts.',
    '["GitHub OIDC IAM roles (zero long-lived access keys)", "S3 remote state bucket with encryption and locking", "Static site sync and CloudFront cache invalidation workflow", "Docker build, ECR push, and SSM rolling deployment", "Rollback procedure tested on staging"]'::jsonb,
    '2 weeks',
    'Automation',
    5500000,
    TRUE,
    3
),
(
    'observability-incident-drill',
    'KF-04',
    'Observability & Recovery Audit',
    'reliability',
    'CloudWatch instrumentation for memory, disk, and structured JSON application logs alongside actionable alarms, SNS routing, and chaos-drill validation.',
    '["CloudWatch Agent memory/disk/log group configuration", "Alarms for CPU saturation, ALB 5xx rate, and unhealthy hosts", "SNS escalation topics and runbook linkage", "Four live failure simulations with post-incident reports", "FinOps cost-review memo and right-sizing recommendations"]'::jsonb,
    '10 days',
    'Audit',
    3500000,
    TRUE,
    4
),
(
    'architecture-review',
    'KF-05',
    'Cloud Architecture & FinOps Review',
    'advisory',
    'Focused engineering review of an existing AWS environment covering network blast radius, RDS sizing, NAT/endpoint egress costs, and security posture.',
    '["Two 90-minute technical review sessions", "Prioritized risk register (security, availability, cost)", "Right-sizing table with monthly INR/USD projections", "Written remediation roadmap for the next 90 days"]'::jsonb,
    '5 days',
    'Advisory',
    1800000,
    TRUE,
    5
)
ON CONFLICT (slug) DO UPDATE SET
    code           = EXCLUDED.code,
    name           = EXCLUDED.name,
    category       = EXCLUDED.category,
    summary        = EXCLUDED.summary,
    deliverables   = EXCLUDED.deliverables,
    duration_label = EXCLUDED.duration_label,
    tier_label     = EXCLUDED.tier_label,
    price_paise    = EXCLUDED.price_paise,
    is_active      = EXCLUDED.is_active,
    sort_order     = EXCLUDED.sort_order,
    updated_at     = NOW();
