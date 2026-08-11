import "server-only";

const DEMO_ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const DEMO_USER_ID = "22222222-2222-4222-8222-222222222222";

export function crmDevelopmentContext() {
  const organizationId = process.env.CRM_DEV_ORGANIZATION_ID ??
    (process.env.NODE_ENV === "production" ? "" : DEMO_ORGANIZATION_ID);
  const userId = process.env.CRM_DEV_USER_ID ??
    (process.env.NODE_ENV === "production" ? "" : DEMO_USER_ID);

  if (!organizationId || !userId) {
    throw new Error(
      "CRM development identity is unavailable. Firebase authentication must be configured before production use.",
    );
  }
  return { organizationId, userId };
}
