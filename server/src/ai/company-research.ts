import { prisma } from '../config/prisma.js';

export interface CompanyIntelligence {
  companyName: string;
  industry: string;
  summary: string;
  productsOrFocus: string[];
  interviewFocus: string[];
  domainScenarios: {
    technical: string;
    architecture: string;
    roleChallenge: string;
    cultureNote: string;
  };
  source: string;
}

interface CuratedCompanyProfile {
  aliases: string[];
  canonicalName: string;
  industry: string;
  summary: string;
  productsOrFocus: string[];
  interviewFocus: string[];
  domainScenarios: CompanyIntelligence['domainScenarios'];
}

const CURATED_COMPANIES: CuratedCompanyProfile[] = [
  {
    aliases: ['razorpay'],
    canonicalName: 'Razorpay',
    industry: 'Fintech & Digital Payments',
    summary: 'Leading Indian fintech platform powering payment gateways, UPI infrastructure, payouts (RazorpayX), and business banking for merchants.',
    productsOrFocus: ['Payment Gateway & Checkout', 'UPI & Webhook Processing', 'RazorpayX Banking', 'Fraud & Risk Engines'],
    interviewFocus: ['Idempotency & zero-double-charge payment flows', 'High-throughput API reliability & webhook retries', 'Security, PCI-DSS compliance & reconciliation'],
    domainScenarios: {
      technical: 'Preventing duplicate charges when payment webhooks or client retries fire simultaneously at Razorpay',
      architecture: 'Designing a fault-tolerant payment checkout & ledger reconciliation service handling peak sale spikes',
      roleChallenge: 'Handling merchant settlement delays, bank gateway timeouts, or payment failure spikes transparently',
      cultureNote: 'Ownership, customer obsession for merchants, and high reliability under financial SLAs',
    },
  },
  {
    aliases: ['swiggy'],
    canonicalName: 'Swiggy',
    industry: 'Food Delivery & Quick Commerce',
    summary: 'Indian on-demand convenience platform operating Swiggy Food Delivery, Instamart quick commerce, and hyperlocal logistics across cities.',
    productsOrFocus: ['Food Delivery Marketplace', 'Swiggy Instamart', 'Real-time Rider Dispatch', 'ETA & Surge Pricing'],
    interviewFocus: ['Low-latency geospatial search & ETA accuracy', 'Concurrency during peak meal-time traffic', 'Scalable order state machines'],
    domainScenarios: {
      technical: 'Keeping restaurant search, live cart pricing, and rider tracking updates fast during dinner peak hours at Swiggy',
      architecture: 'Designing real-time order-to-delivery-partner assignment and live ETA tracking across dark stores',
      roleChallenge: 'Balancing delivery speed, order cancellations, and peak rain/festival demand surges without degraded UX',
      cultureNote: 'Fast iteration, hyperlocal customer empathy, and bias for action',
    },
  },
  {
    aliases: ['zomato', 'blinkit'],
    canonicalName: 'Zomato / Blinkit',
    industry: 'Food Tech & Quick Commerce',
    summary: 'Indian food delivery and 10-minute quick-commerce ecosystem managing live restaurant menus, dark-store inventory, and fleet logistics.',
    productsOrFocus: ['Live Menu & Catalog Sync', '10-Min Dark Store Fulfillment', 'Fleet Routing & Dispatch'],
    interviewFocus: ['Real-time inventory accuracy & race-condition handling', 'High-scale search & ranking', 'Operational reliability'],
    domainScenarios: {
      technical: 'Preventing overselling the last unit of an Instamart/Blinkit SKU when multiple users check out together',
      architecture: 'Designing hyperlocal dark-store inventory sync and live delivery rider status streaming',
      roleChallenge: 'Improving search-to-order conversion while keeping catalog and availability accurate in real time',
      cultureNote: 'Speed of execution, metric-driven thinking, and customer-first problem solving',
    },
  },
  {
    aliases: ['zoho', 'zoho corporation'],
    canonicalName: 'Zoho Corporation',
    industry: 'SaaS & Enterprise Cloud Suite',
    summary: 'Global B2B software company built from India offering 55+ integrated business apps including Zoho CRM, Books, Mail, People, and Creator.',
    productsOrFocus: ['Zoho CRM & Desk', 'Zoho Books Finance', 'Multi-Tenant Cloud SaaS', 'Custom Workflow Engines'],
    interviewFocus: ['Strong CS/DSA fundamentals & clean modular code', 'Multi-tenant RBAC, permissions & data isolation', 'Long-term maintainability without over-engineering'],
    domainScenarios: {
      technical: 'Implementing strict multi-tenant data isolation and role-based permissions inside an enterprise SaaS app like Zoho CRM',
      architecture: 'Designing customizable workflow automation rules and bulk import pipelines for thousands of B2B tenants',
      roleChallenge: 'Shipping clean, backward-compatible features across interconnected B2B suites without breaking existing customers',
      cultureNote: 'Craftsmanship, deep fundamentals, self-reliance, and customer-centric simplicity',
    },
  },
  {
    aliases: ['freshworks'],
    canonicalName: 'Freshworks',
    industry: 'B2B SaaS & Customer Experience',
    summary: 'Enterprise SaaS platform providing Freshdesk, Freshsales, and Freshservice for customer support, CRM, and IT service management.',
    productsOrFocus: ['Freshdesk Omnichannel', 'Freshsales CRM', 'ITSM & AI Workflows'],
    interviewFocus: ['Multi-tenant SaaS scalability', 'Event-driven ticket/webhook pipelines', 'Customer-focused product clarity'],
    domainScenarios: {
      technical: 'Processing high-volume customer support webhooks and SLA timers reliably for enterprise tenants at Freshworks',
      architecture: 'Designing an omnichannel ticketing queue with real-time agent updates and SLA breach alerts',
      roleChallenge: 'Reducing onboarding friction while supporting complex enterprise rules and custom fields',
      cultureNote: 'Craftsmanship, employee ownership, and delightful customer experiences',
    },
  },
  {
    aliases: ['flipkart'],
    canonicalName: 'Flipkart',
    industry: 'E-Commerce & Supply Chain',
    summary: 'One of India’s largest e-commerce marketplaces handling massive catalog search, flash sales (Big Billion Days), payments, and Ekart logistics.',
    productsOrFocus: ['Marketplace Catalog & Search', 'Flash Sale Checkout', 'Ekart Logistics & Fulfilment'],
    interviewFocus: ['Machine-coding / LLD clean OOP design', 'Handling Big Billion Days flash-sale traffic spikes', 'Distributed caching & inventory locking'],
    domainScenarios: {
      technical: 'Building extensible low-level design and concurrency-safe cart/inventory reservation for flash sales at Flipkart',
      architecture: 'Designing a resilient product search, pricing, and inventory system for millions of concurrent shoppers',
      roleChallenge: 'Protecting checkout conversion during 10x sale traffic without stale stock or price mismatches',
      cultureNote: 'Audacity, bias for action, and customer-first engineering',
    },
  },
  {
    aliases: ['tcs', 'tata consultancy services'],
    canonicalName: 'Tata Consultancy Services (TCS)',
    industry: 'IT Services & Enterprise Consulting',
    summary: 'Global IT services, consulting, and enterprise digital transformation leader serving banking, retail, healthcare, and telecom clients worldwide.',
    productsOrFocus: ['Enterprise App Modernization', 'Cloud Migration & ERP', 'Core Banking & Client Delivery'],
    interviewFocus: ['Core language, SQL, OOP & DBMS clarity', 'Production support, SLA adherence & communication', 'Enterprise project adaptability'],
    domainScenarios: {
      technical: 'Troubleshooting slow SQL queries, API regressions, and production logs in a multi-tier enterprise application',
      architecture: 'Migrating a legacy monolithic enterprise module to modular cloud services with zero client downtime',
      roleChallenge: 'Managing strict client SLAs, changing requirements, and cross-timezone stakeholder communication',
      cultureNote: 'Integrity, continuous learning, client trust, and collaborative delivery',
    },
  },
  {
    aliases: ['infosys', 'wipro', 'hcl', 'tech mahindra', 'cognizant', 'capgemini', 'accenture'],
    canonicalName: 'Enterprise IT & Consulting',
    industry: 'IT Services, Cloud & Digital Consulting',
    summary: 'Global technology consulting and delivery organization delivering cloud, software engineering, data, and managed services for Fortune 500 enterprises.',
    productsOrFocus: ['Cloud & DevOps Transformation', 'Enterprise Full-Stack Delivery', 'Data & QA Automation'],
    interviewFocus: ['Strong fundamentals (OOP, SQL, APIs, testing)', 'Client requirement clarity & documentation', 'Teamwork and reliable sprint execution'],
    domainScenarios: {
      technical: 'Ensuring clean API contracts, automated regression testing, and predictable defect resolution across enterprise sprints',
      architecture: 'Integrating new microservices cleanly with existing enterprise databases and authentication systems',
      roleChallenge: 'Balancing fast client delivery expectations with code quality, security compliance, and documentation',
      cultureNote: 'Accountability, continuous upskilling, and client-centric teamwork',
    },
  },
  {
    aliases: ['google', 'alphabet'],
    canonicalName: 'Google',
    industry: 'Search, Cloud, AI & Consumer Platforms',
    summary: 'Global technology leader in Search, YouTube, Android, Chrome, Google Cloud, and frontier AI systems operating at planetary scale.',
    productsOrFocus: ['Search & Ads', 'Google Cloud & Workspace', 'Android & Chrome', 'Gemini & Large-Scale AI'],
    interviewFocus: ['Data structures, algorithms & edge-case optimality', 'Distributed systems scale & latency guarantees', 'Googleyness: ambiguity handling & collaborative rigor'],
    domainScenarios: {
      technical: 'Optimizing algorithmic time/space complexity and handling extreme edge cases cleanly under planet-scale data',
      architecture: 'Designing a globally replicated, low-latency service with graceful degradation and observability',
      roleChallenge: 'Driving technical alignment across ambiguous problems without sacrificing long-term code health',
      cultureNote: 'Intellectual humility, data-backed decisions, and user-first engineering excellence',
    },
  },
  {
    aliases: ['amazon', 'aws'],
    canonicalName: 'Amazon',
    industry: 'E-Commerce, Cloud (AWS) & Logistics',
    summary: 'Global e-commerce and cloud computing leader driven by AWS infrastructure, marketplace scale, and Amazon’s 16 Leadership Principles.',
    productsOrFocus: ['Amazon Marketplace', 'AWS Cloud Infrastructure', 'Fulfillment & Prime'],
    interviewFocus: ['Amazon Leadership Principles (Customer Obsession, Ownership, Dive Deep)', 'Scalable distributed design & operational excellence', 'Quantified impact via STAR stories'],
    domainScenarios: {
      technical: 'Diving deep into root causes of production latency or distributed consistency issues with measurable SLAs',
      architecture: 'Designing a highly available, horizontally scalable service on cloud primitives with alarms and backpressure',
      roleChallenge: 'Making pragmatic trade-offs ("Have Backbone; Disagree and Commit") while delivering results fast',
      cultureNote: 'Customer Obsession, Ownership, Bias for Action, and Dive Deep',
    },
  },
  {
    aliases: ['microsoft'],
    canonicalName: 'Microsoft',
    industry: 'Cloud (Azure), Productivity & AI Platforms',
    summary: 'Global enterprise software, cloud (Azure), developer tools (GitHub, VS Code), and AI copilot leader focused on growth mindset.',
    productsOrFocus: ['Microsoft Azure', 'Microsoft 365 & Copilot', 'GitHub & Developer Ecosystem'],
    interviewFocus: ['Clean system modularity & API ergonomics', 'Security, reliability & backward compatibility', 'Growth mindset & inclusive collaboration'],
    domainScenarios: {
      technical: 'Writing well-tested, maintainable code with clear interfaces that other engineering teams can extend safely',
      architecture: 'Designing an enterprise-grade multi-region cloud workflow with Entra/RBAC auth and auditability',
      roleChallenge: 'Evolving widely used products smoothly without breaking backward compatibility for enterprise users',
      cultureNote: 'Growth mindset ("learn-it-all"), customer obsession, and One Microsoft collaboration',
    },
  },
  {
    aliases: ['paytm', 'phonepe', 'cred', 'zerodha', 'groww'],
    canonicalName: 'Indian Fintech & WealthTech',
    industry: 'Fintech, UPI & Financial Services',
    summary: 'High-scale Indian consumer fintech platform operating UPI payments, credit, broking, or wealth products under strict regulatory standards.',
    productsOrFocus: ['High-Volume UPI / Trading Flows', 'KYC & Regulatory Compliance', 'Real-Time Risk Monitoring'],
    interviewFocus: ['Transactional consistency & database locking', 'Zero-downtime releases & audit trails', 'Latency optimization for mobile users'],
    domainScenarios: {
      technical: 'Preventing race conditions during concurrent wallet/account updates or order placements',
      architecture: 'Designing an auditable, idempotent transaction ledger with real-time anomaly alerts',
      roleChallenge: 'Shipping user-friendly financial features without violating strict compliance and security rules',
      cultureNote: 'High trust, precision under scale, and strong engineering ownership',
    },
  },
];

function inferIndustryFromText(text: string): string {
  const lower = text.toLowerCase();
  if (/(payment|fintech|upi|bank|credit|lending|insurance|wealth|trading)/.test(lower)) {
    return 'Fintech & Financial Services';
  }
  if (/(e-commerce|ecommerce|retail|delivery|logistics|marketplace|grocery)/.test(lower)) {
    return 'E-Commerce & Logistics';
  }
  if (/(saas|crm|cloud|software|developer|api|analytics|ai|artificial intelligence)/.test(lower)) {
    return 'Software, Cloud & SaaS';
  }
  if (/(consulting|outsourcing|it services|information technology)/.test(lower)) {
    return 'IT Services & Consulting';
  }
  if (/(health|medical|pharma|clinic|hospital)/.test(lower)) {
    return 'Healthcare & HealthTech';
  }
  if (/(education|edtech|learning|university)/.test(lower)) {
    return 'EdTech & Learning';
  }
  return 'Technology & Business Operations';
}

function buildDynamicScenarios(companyName: string, industry: string, summary: string): CompanyIntelligence['domainScenarios'] {
  return {
    technical: `Solving real data consistency, error-handling, and performance issues relevant to ${companyName} (${industry})`,
    architecture: `Designing a scalable, secure core workflow suited for ${companyName}'s products (${summary.slice(0, 110)}${summary.length > 110 ? '...' : ''})`,
    roleChallenge: `Delivering measurable user and business outcomes quickly in ${companyName}'s ${industry.toLowerCase()} environment`,
    cultureNote: `Clear ownership, structured problem solving, and practical understanding of ${companyName}'s business`,
  };
}

function isBiographyArticle(description?: string, extract?: string): boolean {
  const combined = `${description || ''} ${extract || ''}`.toLowerCase();
  return /\b(born \d{4}|entrepreneur|politician|actor|actress|cricketer|singer|founder of)\b/.test(combined) &&
    !/\b(is an?|was an?)\b[^.]{0,60}\b(company|corporation|platform|startup|firm|enterprise|bank|provider)\b/.test(combined);
}

async function fetchWikipediaCompanySummary(company: string): Promise<{
  title: string;
  description: string;
  extract: string;
} | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const clean = company.trim();
    const directRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean.replace(/\s+/g, '_'))}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
      }
    );

    if (directRes.ok) {
      const directData = (await directRes.json()) as {
        type?: string;
        title?: string;
        description?: string;
        extract?: string;
      };
      if (
        directData.type === 'standard' &&
        directData.extract &&
        !isBiographyArticle(directData.description, directData.extract)
      ) {
        return {
          title: directData.title || clean,
          description: directData.description || '',
          extract: directData.extract,
        };
      }
    }

    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${clean} company`
    )}&format=json&srlimit=4`;
    const searchRes = await fetch(searchUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
    });
    if (!searchRes.ok) return null;

    const searchData = (await searchRes.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const candidates = searchData.query?.search || [];
    const normalizedTarget = clean.toLowerCase();

    const matched = candidates.find((c) => {
      const title = (c.title || '').toLowerCase();
      const snippet = (c.snippet || '').toLowerCase();
      const nameHit = title.includes(normalizedTarget) || normalizedTarget.includes(title.replace(/\s+corporation|\s+limited|\s+inc\.?/g, '').trim());
      const looksLikeCompany = /(company|corporation|limited|platform|software|technology|services|bank|startup)/.test(
        `${title} ${snippet}`
      );
      return nameHit && looksLikeCompany;
    });

    if (!matched?.title) return null;

    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(matched.title.replace(/\s+/g, '_'))}`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'CareerPilot/1.0', Accept: 'application/json' },
      }
    );
    if (!summaryRes.ok) return null;

    const summaryData = (await summaryRes.json()) as {
      type?: string;
      title?: string;
      description?: string;
      extract?: string;
    };

    if (
      summaryData.type !== 'standard' ||
      !summaryData.extract ||
      isBiographyArticle(summaryData.description, summaryData.extract)
    ) {
      return null;
    }

    return {
      title: summaryData.title || matched.title,
      description: summaryData.description || '',
      extract: summaryData.extract,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Researches a target company using curated industry intelligence, live Wikipedia API,
 * and CareerPilot's active job postings so interview questions match the real company.
 */
export async function researchCompanyContext(company: string): Promise<CompanyIntelligence> {
  const cleanName = company.trim();
  const normalized = cleanName.toLowerCase();

  // 1. Check curated company interview intelligence
  const curated = CURATED_COMPANIES.find((entry) =>
    entry.aliases.some(
      (alias) =>
        normalized === alias ||
        normalized.includes(alias) ||
        (normalized.length >= 4 && alias.includes(normalized))
    )
  );

  // 2. Check internal active/synced jobs matching this company for live role keywords
  const matchingJob = await prisma.job
    .findFirst({
      where: {
        company: { contains: cleanName, mode: 'insensitive' },
      },
      orderBy: { fetchedAt: 'desc' },
      select: {
        title: true,
        requiredSkills: true,
        description: true,
      },
    })
    .catch(() => null);

  if (curated) {
    const mergedProducts = [...curated.productsOrFocus];
    if (matchingJob?.requiredSkills?.length) {
      for (const s of matchingJob.requiredSkills.slice(0, 3)) {
        if (!mergedProducts.some((p) => p.toLowerCase().includes(s.toLowerCase()))) {
          mergedProducts.push(s);
        }
      }
    }

    return {
      companyName: cleanName,
      industry: curated.industry,
      summary: curated.summary,
      productsOrFocus: mergedProducts.slice(0, 6),
      interviewFocus: curated.interviewFocus,
      domainScenarios: curated.domainScenarios,
      source: matchingJob ? 'Verified Company Profile + Live Job Data' : 'Verified Company Profile',
    };
  }

  // 3. Live Wikipedia REST lookup for any global/Indian company not in curated map
  const wiki = await fetchWikipediaCompanySummary(cleanName);
  if (wiki) {
    const shortExtract = wiki.extract.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').trim();
    const industry = inferIndustryFromText(`${wiki.description} ${shortExtract}`);
    const productsOrFocus = [
      ...(matchingJob?.requiredSkills?.slice(0, 4) || []),
      wiki.description || industry,
    ].filter(Boolean);

    return {
      companyName: wiki.title || cleanName,
      industry,
      summary: shortExtract,
      productsOrFocus: productsOrFocus.slice(0, 5),
      interviewFocus: [
        `Practical understanding of ${cleanName}'s domain (${industry})`,
        'Role-specific problem solving, clean execution & edge-case handling',
        'Structured STAR examples aligned with business impact',
      ],
      domainScenarios: buildDynamicScenarios(cleanName, industry, shortExtract),
      source: matchingJob ? 'Live Wikipedia Research + Job Data' : 'Live Wikipedia Research',
    };
  }

  // 4. Fallback using live Job description/skills if present in CareerPilot DB
  if (matchingJob) {
    const snippet = matchingJob.description.slice(0, 220).trim();
    const industry = inferIndustryFromText(`${matchingJob.title} ${snippet}`);
    return {
      companyName: cleanName,
      industry,
      summary: `${cleanName} hiring context derived from active ${matchingJob.title} listing: ${snippet}${matchingJob.description.length > 220 ? '...' : ''}`,
      productsOrFocus: matchingJob.requiredSkills.slice(0, 5),
      interviewFocus: [
        `Hands-on mastery of ${matchingJob.requiredSkills.slice(0, 3).join(', ') || 'core role skills'}`,
        `Solving real ${matchingJob.title} scenarios cleanly`,
        'Ownership, quality assurance, and team communication',
      ],
      domainScenarios: buildDynamicScenarios(cleanName, industry, snippet),
      source: 'Live Job Listing Context',
    };
  }

  // 5. Generic structured company brief for private/new startups
  const genericSummary = `${cleanName} operates as an independent/growing organization where teams value strong fundamentals, rapid execution, and clear ownership.`;
  return {
    companyName: cleanName,
    industry: 'Growth / Modern Tech & Operations',
    summary: genericSummary,
    productsOrFocus: ['Core Product & Service Execution', 'Reliability & User Experience'],
    interviewFocus: [
      `Clear fundamentals tailored to the ${cleanName} role`,
      'End-to-end problem solving under practical constraints',
      'Structured communication and ownership examples',
    ],
    domainScenarios: buildDynamicScenarios(cleanName, 'Modern Tech & Operations', genericSummary),
    source: 'Role & Domain Analysis',
  };
}
