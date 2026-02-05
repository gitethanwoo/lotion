import GitHub from "@auth/core/providers/github";
import { convexAuth } from "@convex-dev/auth/server";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    GitHub({
      authorization: {
        params: {
          // Profile + repo access for cloning/pushing
          scope: "read:user user:email repo",
        },
      },
      profile(githubProfile, tokens) {
        return {
          id: String(githubProfile.id),
          name: githubProfile.name ?? githubProfile.login ?? undefined,
          email: githubProfile.email ?? undefined,
          image: githubProfile.avatar_url ?? undefined,
          githubId: String(githubProfile.id),
          githubLogin: githubProfile.login ?? undefined,
          githubAccessToken: tokens.access_token ?? undefined,
          githubRefreshToken: tokens.refresh_token ?? undefined,
          githubTokenExpiresAt: tokens.expires_at ?? undefined,
        };
      },
    }),
  ],
});
