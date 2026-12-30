/**
 * Idempotent seed for public-site content.
 * Only facts the owner has confirmed are filled in. Everything else stays empty
 * so it can be completed from the dashboard (Phase 2). Re-running it never
 * overwrites edits: existing rows are left as they are.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const services = [
  {
    slug: "website-development",
    icon: "globe",
    title: "Website Development",
    summary: "Fast, professional company websites that explain what you do and turn visitors into inquiries.",
    description:
      "Your website is often the first conversation a client has with your business. We design and build responsive, accessible sites that load fast, rank well in search and are easy for your team to update.\n\nEvery site is built on a modern stack with a content system you control, so changing text, services or projects never needs a developer.",
    features: ["Responsive design for phone, tablet and desktop", "Content you can edit yourself", "SEO foundations and fast loading", "Contact and inquiry forms", "Analytics setup", "Hosting and domain setup"],
  },
  {
    slug: "web-application-development",
    icon: "app",
    title: "Web Application Development",
    summary: "Full-stack web apps with accounts, roles, data and workflows, built to scale with your users.",
    description:
      "From customer portals to internal tools, we build web applications with secure sign-in, role-based access, a real database and clean, tested code.\n\nWe work in short cycles so you can use and review working software early, and the architecture leaves room for the features you'll need next.",
    features: ["Secure authentication and roles", "Database design and APIs", "Responsive, app-like interfaces", "Automated tests", "Deployment and monitoring", "Documentation and handover"],
  },
  {
    slug: "custom-software-development",
    icon: "code",
    title: "Custom Software Development",
    summary: "Software shaped around your exact process when off-the-shelf tools don't fit.",
    description:
      "When spreadsheets and generic tools start slowing your team down, custom software can remove the friction. We study how your business works and build exactly what it needs, nothing more.\n\nYou own the code, and we document it so it can grow with you.",
    features: ["Process and requirements analysis", "Tailored features and workflows", "Integration with your existing tools", "Clear ownership of code and data", "Ongoing improvements"],
  },
  {
    slug: "business-management-systems",
    icon: "layers",
    title: "Business Management Systems",
    summary: "One system for your people, clients, projects, tasks and finances.",
    description:
      "We build management systems that bring scattered information into one place: employees and roles, clients, projects, tasks, approvals, invoices and reports.\n\nEach system is designed around your operations, with permissions that make sure everyone sees exactly what they should.",
    features: ["Employee and client management", "Projects, tasks and milestones", "Role-based permissions", "Invoices and payment tracking", "Reports and audit trails", "Client portals"],
  },
  {
    slug: "dashboard-analytics",
    icon: "chart",
    title: "Dashboard & Analytics Development",
    summary: "Dashboards that show the numbers that matter, updated automatically.",
    description:
      "We turn your data into clear dashboards for KPIs, performance and operations, so decisions are based on current numbers rather than last month's spreadsheet.\n\nDashboards connect to your existing data sources and can be tailored per role, from management overviews to team-level detail.",
    features: ["KPI and performance tracking", "Interactive charts and filters", "Role-specific views", "Scheduled reports", "Data source integration"],
  },
  {
    slug: "database-architecture",
    icon: "database",
    title: "Database Architecture",
    summary: "Data models that stay fast, consistent and secure as your business grows.",
    description:
      "A well-designed database is the foundation of every reliable system. We design schemas, indexes, migrations and backup strategies that keep your data correct and your application fast.\n\nWe also review and improve existing databases that have become slow or hard to change.",
    features: ["Schema and relationship design", "Performance and indexing", "Migrations and versioning", "Backup and recovery planning", "Data security and access control"],
  },
  {
    slug: "api-integration",
    icon: "plug",
    title: "API Integration",
    summary: "Connect your systems, payment providers and third-party services so data flows on its own.",
    description:
      "We connect your software to the services you already use, such as payment gateways, email, accounting, CRMs and messaging, and build APIs that let your own systems talk to each other.\n\nIntegrations are built with retries, logging and error handling, so you know when something needs attention.",
    features: ["Third-party API integrations", "Custom REST APIs", "Webhooks and sync jobs", "Authentication and security", "Monitoring and error handling"],
  },
  {
    slug: "workflow-automation",
    icon: "flow",
    title: "Workflow Automation",
    summary: "Automate repetitive work: scheduling, reminders, reports and approvals.",
    description:
      "Many hours each week go into tasks software can do: generating reports, sending reminders, moving data between tools, routing approvals. We find those tasks and automate them reliably.\n\nAutomations are visible and auditable, so your team stays in control.",
    features: ["Automated scheduling", "Report generation and delivery", "Notifications and reminders", "Approval workflows", "Data sync between tools"],
  },
  {
    slug: "ui-ux-design",
    icon: "pen",
    title: "UI/UX Design",
    summary: "Clear, modern interfaces that people understand and enjoy using.",
    description:
      "Good design makes software easier to learn and faster to use. We design interfaces from user flows to polished screens, with a consistent design system that makes future features faster to build.\n\nDesigns are tested on real devices, for phone and desktop alike.",
    features: ["User flows and wireframes", "Visual design and branding", "Design systems and components", "Responsive and mobile design", "Accessibility"],
  },
  {
    slug: "maintenance-support",
    icon: "wrench",
    title: "Maintenance & Technical Support",
    summary: "Updates, monitoring, fixes and improvements after launch.",
    description:
      "Software needs care after launch. We keep your systems secure, updated and running, fix issues quickly and keep improving features as your needs change.\n\nSupport can be tailored to your systems, from on-call fixes to a regular improvement schedule.",
    features: ["Security and dependency updates", "Monitoring and uptime", "Bug fixes", "Performance tuning", "Feature improvements", "Backups and recovery checks"],
  },
];

// Only the facts the owner provided. Role, status, technologies and screenshots
// are left empty until confirmed in the dashboard.
const portfolio = [
  {
    slug: "kalesa-gopro-middle-east",
    name: "Kalesa GOpro Middle East",
    category: "Business systems",
    overview: "A business performance and KPI management ecosystem.",
    featured: true,
    published: true,
    order: 1,
  },
  {
    slug: "natwin",
    name: "NatWin",
    category: "Fitness & client management",
    overview: "A fitness platform for gyms, personal trainers and client management.",
    featured: true,
    published: true,
    order: 2,
  },
  { slug: "custom-dashboards", name: "Custom dashboards and analytics systems", category: "Dashboards & analytics", order: 3 },
  { slug: "workforce-management", name: "Employee and workforce management systems", category: "Business systems", order: 4 },
  { slug: "scheduling-reporting-tools", name: "Automated scheduling and reporting tools", category: "Automation", order: 5 },
  { slug: "custom-business-web-apps", name: "Custom business web applications", category: "Web applications", order: 6 },
];

async function main() {
  for (const [i, s] of services.entries()) {
    await db.service.upsert({ where: { slug: s.slug }, update: {}, create: { ...s, order: i + 1 } });
  }
  for (const p of portfolio) {
    await db.portfolioProject.upsert({ where: { slug: p.slug }, update: {}, create: p });
  }
  await db.founderProfile.upsert({
    where: { id: "founder" },
    update: {},
    create: {
      id: "founder",
      name: "Maro",
      headline: "Founder of Z.Dev · Software Engineer · System Architect",
      intro:
        "I'm the founder of Z.Dev and a software and web engineer. I design and build business systems end to end, from the database and backend to the interface people use every day.\n\nI started Z.Dev to help companies run on software that fits the way they actually work.",
      philosophy:
        "Understand the business before writing code. Keep systems simple, secure and well structured, so they stay easy to change as the company grows.",
      vision:
        "Z.Dev's goal is to become the technology partner growing businesses rely on: one team for their public presence and the systems that run their operations.",
      interests: [
        "Business management systems and internal tools",
        "KPI dashboards and analytics",
        "Workflow automation",
        "Database and system architecture",
      ],
      skills: [],
    },
  });
  console.log(`Seeded ${services.length} services, ${portfolio.length} portfolio entries, founder profile.`);
  // Vercel previews share the production database, so only a production deploy
  // (or a non-Vercel setup) may publish the address. Once the row exists it
  // belongs to Portal > Settings and is never touched here.
  if (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production") {
    await db.siteSetting.upsert({
      where: { key: "contact" },
      update: {},
      create: { key: "contact", value: { email: "zdev.development@gmail.com" } },
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
