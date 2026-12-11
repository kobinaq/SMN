/**
 * Public IA redirects for the v2 sitemap.
 * Destinations are final URLs. Do not point one of these at another source.
 * `/contact`, `/events`, `/apply`, `/login`, and `/signup` stay as pages.
 * Careers, jobs, mentor, /connect and public profile (/u) URLs redirect to /about.
 * Program URLs use the US spelling: "specialised" variants go to the US route.
 */
export const publicRedirects = [
  { source: "/programs/social-media-marketing", destination: "/programs/cohorts/social-media-marketing", permanent: true },
  { source: "/programs/one-on-one-training", destination: "/programs/one-on-one", permanent: true },
  { source: "/programs/organisational-training", destination: "/programs/specialized-marketing-workshops", permanent: true },
  { source: "/programs/organizational-training", destination: "/programs/specialized-marketing-workshops", permanent: true },
  { source: "/programs/specialised-marketing-workshops", destination: "/programs/specialized-marketing-workshops", permanent: true },

  { source: "/learn/social-media-marketing-ai-programme", destination: "/programs/cohorts/social-media-marketing", permanent: true },
  { source: "/learn/cohort", destination: "/programs/cohorts/social-media-marketing", permanent: true },
  { source: "/learn/one-on-one-training", destination: "/programs/one-on-one", permanent: true },
  { source: "/learn/organisational-training", destination: "/programs/specialized-marketing-workshops", permanent: true },
  { source: "/learn/courses", destination: "/programs", permanent: true },
  { source: "/learn", destination: "/programs", permanent: true },
  { source: "/learn/:path*", destination: "/programs", permanent: true },

  { source: "/academy", destination: "/programs", permanent: true },
  { source: "/academy/:path*", destination: "/programs", permanent: true },

  { source: "/grow/templates", destination: "/resources#tools", permanent: true },
  { source: "/grow/guides", destination: "/resources#tools", permanent: true },
  { source: "/grow", destination: "/resources", permanent: true },
  { source: "/grow/:slug", destination: "/resources/:slug", permanent: true },

  { source: "/insights", destination: "/resources", permanent: true },
  { source: "/insights/:slug", destination: "/resources/:slug", permanent: true },

  { source: "/experience", destination: "/programs", permanent: true },
  { source: "/simulations", destination: "/programs", permanent: true },

  { source: "/community", destination: "/resources#subscribe", permanent: true },
  { source: "/community/:path*", destination: "/resources#subscribe", permanent: true },

  { source: "/partner", destination: "/partnerships", permanent: true },
  { source: "/employers", destination: "/partnerships", permanent: true },
  { source: "/employers/:path*", destination: "/partnerships", permanent: true },

  { source: "/stories", destination: "/about", permanent: true },

  { source: "/careers", destination: "/about", permanent: true },
  { source: "/careers/:path*", destination: "/about", permanent: true },
  { source: "/mentors", destination: "/about", permanent: true },
  { source: "/mentors/:path*", destination: "/about", permanent: true },
  { source: "/connect", destination: "/about", permanent: true },
  { source: "/connect/mentors", destination: "/about", permanent: true },
  { source: "/connect/mentors/:path*", destination: "/about", permanent: true },
  { source: "/connect/:path*", destination: "/about", permanent: true },
  { source: "/u", destination: "/about", permanent: true },
  { source: "/u/:path*", destination: "/about", permanent: true },
  { source: "/mentorship", destination: "/about", permanent: true },
  { source: "/mentorship/:path*", destination: "/about", permanent: true },
] as const;

/**
 * Member and staff screens removed in Phase 6 (mentors, jobs board, Career Coach,
 * old catalogue editor). Old bookmarks land on the matching home screen.
 */
export const retiredAppRedirects = [
  { source: "/app/mentors", destination: "/app", permanent: true },
  { source: "/app/mentors/:path*", destination: "/app", permanent: true },
  { source: "/app/opportunities", destination: "/app", permanent: true },
  { source: "/app/opportunities/:path*", destination: "/app", permanent: true },
  { source: "/app/career-coach", destination: "/app", permanent: true },
  { source: "/app/career-coach/:path*", destination: "/app", permanent: true },
  { source: "/staff/mentorship", destination: "/staff", permanent: true },
  { source: "/staff/mentorship/:path*", destination: "/staff", permanent: true },
  { source: "/staff/opportunities", destination: "/staff", permanent: true },
  { source: "/staff/opportunities/:path*", destination: "/staff", permanent: true },
  { source: "/staff/website/courses", destination: "/staff/learning", permanent: true },
  { source: "/staff/website/courses/new", destination: "/staff/learning/courses/new", permanent: true },
  { source: "/staff/website/courses/:path*", destination: "/staff/learning", permanent: true },
] as const;

export function redirectPath(destination: string) {
  return destination.split(/[?#]/)[0] || "/";
}
