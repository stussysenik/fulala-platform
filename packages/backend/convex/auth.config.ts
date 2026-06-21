/**
 * Convex Auth provider config. The single `convex` provider points at this
 * deployment's own issuer (CONVEX_SITE_URL), so JWTs minted by Convex Auth are
 * verified by the same backend that issued them.
 */
export default {
  providers: [
    {
      domain: process.env.CONVEX_SITE_URL,
      applicationID: "convex",
    },
  ],
};
