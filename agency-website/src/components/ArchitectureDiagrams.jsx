import { useState } from 'react';

const TABS = [
  { id: 'traffic', label: 'Traffic path' },
  { id: 'security', label: 'Security boundaries' },
  { id: 'cicd', label: 'CI/CD flow' },
];

export function ArchitectureBlueprint() {
  const [active, setActive] = useState('traffic');

  return (
    <div className="blueprint-frame">
      <div className="blueprint-chrome">
        <div className="window-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="mono blueprint-title">
          topology / ap-south-1 / 10.0.0.0/16
        </span>
        <div className="blueprint-tabs" role="tablist" aria-label="Architecture views">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active === tab.id}
              className={`blueprint-tab ${active === tab.id ? 'is-active' : ''}`}
              onClick={() => setActive(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="blueprint-canvas">
        {active === 'traffic' && (
          <svg
            viewBox="0 0 920 340"
            className="blueprint-svg"
            role="img"
            aria-label="Multi-AZ AWS traffic path separating CloudFront static site from VPC booking engine"
          >
            {/* Route 53 */}
            <rect x="24" y="130" width="128" height="80" rx="6" fill="#FFFFFF" stroke="#181817" strokeWidth="1.2" />
            <text x="88" y="162" textAnchor="middle" className="svg-label">Route 53</text>
            <text x="88" y="182" textAnchor="middle" className="svg-mono">DNS + ACM TLS</text>

            {/* Branch arrows */}
            <path d="M152 152 H214 V72 H256" stroke="#181817" strokeWidth="1.2" fill="none" />
            <path d="M152 188 H214 V240 H256" stroke="#181817" strokeWidth="1.2" fill="none" />
            <polygon points="256,72 248,68 248,76" fill="#181817" />
            <polygon points="256,240 248,236 248,244" fill="#181817" />

            {/* Static Tier */}
            <rect x="244" y="20" width="652" height="104" rx="8" fill="#FBFBFA" stroke="#D8D7D2" strokeDasharray="4 4" />
            <text x="260" y="39" className="svg-zone">PART 1 — ALWAYS AVAILABLE (STATIC TIER)</text>

            <rect x="260" y="50" width="180" height="58" rx="6" fill="#E1F3FE" stroke="#1F6C9F" strokeWidth="1" />
            <text x="350" y="75" textAnchor="middle" className="svg-label">CloudFront CDN</text>
            <text x="350" y="93" textAnchor="middle" className="svg-mono">ACM us-east-1 · OAC</text>

            <line x1="440" y1="79" x2="498" y2="79" stroke="#181817" strokeWidth="1.2" />
            <polygon points="498,79 490,75 490,83" fill="#181817" />

            <rect x="502" y="50" width="186" height="58" rx="6" fill="#FFFFFF" stroke="#181817" strokeWidth="1.2" />
            <text x="595" y="75" textAnchor="middle" className="svg-label">Amazon S3</text>
            <text x="595" y="93" textAnchor="middle" className="svg-mono">Private bucket · media</text>

            <rect x="712" y="50" width="166" height="58" rx="6" fill="#F7F6F3" stroke="#CFCFC9" strokeWidth="1" />
            <text x="795" y="75" textAnchor="middle" className="svg-label">Edge Offload</text>
            <text x="795" y="93" textAnchor="middle" className="svg-mono">80–90% read traffic</text>

            {/* Dynamic VPC */}
            <rect x="244" y="144" width="652" height="176" rx="8" fill="#FBFBFA" stroke="#181817" strokeWidth="1.1" />
            <text x="260" y="164" className="svg-zone">PART 2 — CUSTOM VPC 10.0.0.0/16 (ap-south-1a / ap-south-1b)</text>

            {/* Public Subnet */}
            <rect x="260" y="178" width="184" height="124" rx="6" fill="#FFFFFF" stroke="#D8D7D2" />
            <text x="272" y="196" className="svg-mono-sm">PUBLIC SUBNETS</text>
            <rect x="272" y="210" width="160" height="58" rx="5" fill="#EDF3EC" stroke="#346538" strokeWidth="1" />
            <text x="352" y="235" textAnchor="middle" className="svg-label">ALB (HTTPS 443)</text>
            <text x="352" y="253" textAnchor="middle" className="svg-mono">Probe: GET /health</text>
            <text x="352" y="287" textAnchor="middle" className="svg-mono-sm">IGW · 1× NAT GW</text>

            <line x1="432" y1="239" x2="478" y2="239" stroke="#181817" strokeWidth="1.2" />
            <polygon points="478,239 470,235 470,243" fill="#181817" />

            {/* Private App Subnet */}
            <rect x="466" y="178" width="212" height="124" rx="6" fill="#FFFFFF" stroke="#D8D7D2" />
            <text x="478" y="196" className="svg-mono-sm">PRIVATE APP SUBNETS</text>
            <rect x="478" y="208" width="188" height="32" rx="4" fill="#F7F6F3" stroke="#181817" strokeWidth="1" />
            <text x="572" y="229" textAnchor="middle" className="svg-mono">EC2-A · Docker :3000</text>
            <rect x="478" y="248" width="188" height="32" rx="4" fill="#F7F6F3" stroke="#181817" strokeWidth="1" />
            <text x="572" y="269" textAnchor="middle" className="svg-mono">EC2-B · ASG (no SSH)</text>
            <text x="572" y="294" textAnchor="middle" className="svg-mono-sm">SSM · Parameter Store · ECR</text>

            <line x1="666" y1="239" x2="706" y2="239" stroke="#181817" strokeWidth="1.2" />
            <polygon points="706,239 698,235 698,243" fill="#181817" />

            {/* Private DB Subnet */}
            <rect x="698" y="178" width="182" height="124" rx="6" fill="#FFFFFF" stroke="#D8D7D2" />
            <text x="710" y="196" className="svg-mono-sm">PRIVATE DB SUBNETS</text>
            <rect x="710" y="212" width="158" height="58" rx="5" fill="#FBF3DB" stroke="#956400" strokeWidth="1" />
            <text x="789" y="237" textAnchor="middle" className="svg-label">RDS PostgreSQL</text>
            <text x="789" y="255" textAnchor="middle" className="svg-mono">TCP 5432 · PITR</text>
            <text x="789" y="287" textAnchor="middle" className="svg-mono-sm">No internet route</text>
          </svg>
        )}

        {active === 'security' && (
          <div className="blueprint-grid">
            <div className="bp-card">
              <span className="pill pill--green">Layer 01 · ALB-SG</span>
              <h4>Public Ingress Boundary</h4>
              <p className="mono bp-rule">IN: 443/tcp from 0.0.0.0/0</p>
              <p className="mono bp-rule">OUT: 3000/tcp to EC2-SG only</p>
              <p className="bp-note">Terminates ACM TLS certificate and drops malformed HTTP before touching compute.</p>
            </div>
            <div className="bp-card">
              <span className="pill pill--blue">Layer 02 · EC2-SG</span>
              <h4>Zero-Public-IP Compute</h4>
              <p className="mono bp-rule">IN: 3000/tcp from ALB-SG ID</p>
              <p className="mono bp-rule">IN: 22/tcp — CLOSED</p>
              <p className="bp-note">Accessed strictly via SSM Session Manager with an IAM Instance Profile. Secrets fetched at runtime.</p>
            </div>
            <div className="bp-card">
              <span className="pill pill--yellow">Layer 03 · RDS-SG</span>
              <h4>Isolated Transactional Tier</h4>
              <p className="mono bp-rule">IN: 5432/tcp from EC2-SG ID</p>
              <p className="mono bp-rule">PUBLIC: Disabled</p>
              <p className="bp-note">Automated daily backups, encrypted storage, and parameterized queries from Express pool.</p>
            </div>
            <div className="bp-card">
              <span className="pill pill--red">Layer 04 · Payment</span>
              <h4>Webhook Integrity</h4>
              <p className="mono bp-rule">HMAC SHA256 on raw Buffer</p>
              <p className="mono bp-rule">Idempotent event ledger</p>
              <p className="bp-note">Server computes price from DB, validates webhook amount equality, and ignores duplicate replays.</p>
            </div>
          </div>
        )}

        {active === 'cicd' && (
          <div className="blueprint-grid">
            <div className="bp-card bp-card--wide">
              <span className="pill pill--blue">Static Pipeline</span>
              <h4>GitHub Actions (OIDC) -&gt; S3 -&gt; CloudFront</h4>
              <div className="pipeline-steps mono">
                <span>1. Push to main</span>
                <span>2. Vite build (dist/)</span>
                <span>3. aws s3 sync --delete</span>
                <span>4. CloudFront invalidation</span>
              </div>
              <p className="bp-note">No IAM access keys stored in GitHub secrets. Short-lived STS credentials expire after the job completes.</p>
            </div>
            <div className="bp-card bp-card--wide">
              <span className="pill pill--green">Booking Engine Pipeline</span>
              <h4>GitHub Actions (OIDC) -&gt; ECR -&gt; SSM Run Command</h4>
              <div className="pipeline-steps mono">
                <span>1. Run verification</span>
                <span>2. Multi-stage Docker build</span>
                <span>3. Push tagged image to ECR</span>
                <span>4. SSM pull, restart, health check</span>
              </div>
              <p className="bp-note">Launch Template user data pulls the active SSM image tag so freshly scaled ASG nodes match the deployed release automatically.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
