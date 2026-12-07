/**
 * Standard CTA terminology for the marketing site.
 * Paths follow the Website Structure doc. Hire / jobs / intern public entry
 * points and /connect are retired, so none are defined here.
 */
export const cta = {
  /** Primary member conversion — cohort application */
  applyCohort: {
    label: "Apply for the next cohort",
    shortLabel: "Apply now",
    href: "/programs/cohorts/social-media-marketing",
  },
  /** Header account creation — secondary to Apply */
  joinTsa: {
    label: "Join TSA",
    shortLabel: "Join TSA",
    href: "/signup",
  },
  explorePrograms: {
    label: "Explore our programs",
    href: "/programs",
  },
  exploreServices: {
    label: "Explore our programs",
    href: "/programs",
  },
  viewCohort: {
    label: "Program details",
    href: "/programs/cohorts/social-media-marketing",
  },
  viewCurriculum: {
    label: "View the curriculum",
    href: "/programs/cohorts/social-media-marketing",
  },
  viewCourses: {
    label: "Explore courses",
    href: "/programs",
  },
  viewExperience: {
    label: "Learn about practical work",
    href: "/programs",
  },
  joinCommunity: {
    label: "Join the community",
    href: "/resources#subscribe",
  },
  viewMentors: {
    label: "Mentors",
    href: "/about",
  },
  memberSignIn: {
    label: "Member sign in",
    href: "/login",
  },
  memberSignUp: {
    label: "Create member account",
    href: "/signup",
  },
  partner: {
    label: "Explore partnerships",
    href: "/partnerships",
  },
  contact: {
    label: "Contact TSA",
    href: "/partnerships",
  },
  whatsapp: {
    label: "Chat on WhatsApp",
    communityLabel: "Also get TSA updates on WhatsApp",
    updatesLabel: "Get TSA updates on WhatsApp",
  },
  submitApplication: {
    label: "Submit application",
  },
} as const;
