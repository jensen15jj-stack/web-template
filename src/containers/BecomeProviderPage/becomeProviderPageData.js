import providerPhoto from '../LandingPage/sections/images/provider-family.jpg';
// Content for the Become a Provider page.

const card = (blockId, icon, title, text) => ({
  blockType: 'defaultBlock',
  blockId,
  icon,
  title: { fieldType: 'heading3', content: title },
  text: { fieldType: 'markdown', content: text },
});

const step = (blockId, title, text) => ({
  blockType: 'defaultBlock',
  blockId,
  title: { fieldType: 'heading3', content: title },
  text: { fieldType: 'markdown', content: text },
});

export const becomeProviderPageData = {
  meta: {
    pageTitle: { fieldType: 'metaTitle', content: 'Become a provider | American Neighbor' },
    pageDescription: {
      fieldType: 'metaDescription',
      content:
        'Turn your skills into a business. List your services on American Neighbor, set your own prices and hours, and get paid through the platform.',
    },
  },
  sections: [
    {
      sectionType: 'pageHero',
      sectionId: 'become-hero',
      imageSrc: providerPhoto,
      imageLayout: 'side',
      imageAlt: 'A service member at home with his family',
      tone: 'navy',
      eyebrowText: 'For service members and veterans',
      titleText: 'Build a business, not just a skill',
      descriptionText:
        'Turn your skills into a business as an American Neighbor. List your services, set your own prices and hours, and get paid through the platform.',
      ctaHref: '/signup',
      ctaLabel: 'Start your application',
      secondaryHref: '/trust-and-safety',
      secondaryLabel: 'How verification works',
    },
    {
      sectionType: 'iconCards',
      sectionId: 'become-why',
      tone: 'tinted',
      title: { fieldType: 'heading2', content: 'Why American Neighbor' },
      blocks: [
        card(
          'earn',
          'briefcase',
          'Earn on your schedule',
          'Choose jobs that fit around your duty hours and family time. You decide when you work and what you charge.'
        ),
        card(
          'credential',
          'shield',
          'A community built on service',
          'Every provider is verified as Active Duty, National Guard, Reserve, Veteran or Retiree. For National Guard, Reserve, Veteran and Retiree providers, your branch and status appear on your profile, like "Army National Guard" or "Air Force Retired." For Active Duty providers, we do not show branch or status publicly. Military status is shown for information only. It is not a license, a qualification or an endorsement by the Department of Defense.'
        ),
        card(
          'yours',
          'home',
          "Build something that's yours",
          'Grow a reputation, a customer base, and a business you own — starting with the very next task.'
        ),
      ],
    },
    {
      sectionType: 'steps',
      sectionId: 'become-path',
      title: { fieldType: 'heading2', content: 'Your path to joining' },
      description: {
        fieldType: 'paragraph',
        content: 'Four steps from sign-up to your first job.',
      },
      blocks: [
        step(
          'verify',
          'Verification',
          'We confirm your military service and review your account before you can post a listing.'
        ),
        step(
          'profile',
          'Build your profile',
          'Show your skills, experience, and availability so neighbors can quickly see how you can help.'
        ),
        step(
          'work',
          'Get the work done',
          'Connect with community members, complete tasks, and build your reputation through trusted service.'
        ),
        step(
          'earn',
          'Earn and grow',
          'Get paid for completed jobs, collect reviews, and grow a business that is yours.'
        ),
      ],
    },
    {
      sectionType: 'iconCards',
      sectionId: 'become-activeduty',
      tone: 'tinted',
      blocks: [
        card(
          'activeduty',
          'shield',
          'Serving on Active Duty or full-time orders?',
          'If you serve full time, including National Guard and Reserve members on full-time orders (AGR, mobilized or other active duty orders), choose Active Duty when you sign up. Your Off-Duty Employment request must be routed and on file with your command before you list services, and your branch and status are not shown publicly. Traditional, part-time National Guard and Reserve members who are not on full-time orders choose National Guard or Reserve and follow their unit\'s rules on civilian work. No one may work or promote their business during duty time, including drill and annual training. Promote your business in your personal capacity only: no photos in uniform, no rank or official title in your name or listings, and no unit patches, seals or military logos.'
        ),
        card(
          'own-business',
          'briefcase',
          'You run your own business',
          'Providers are independent, not employees of American Neighbor. You are responsible for any license, permit, and insurance your work requires, and for your own taxes. Skilled Trades providers must list a valid North Carolina license number.'
        ),
      ],
    },
    {
      sectionType: 'iconCards',
      sectionId: 'become-learn',
      tone: 'white',
      title: { fieldType: 'heading2', content: 'What you get' },
      blocks: [
        card(
          'keep-rate',
          'briefcase',
          'Free to list. Keep your full rate.',
          'There is no sign-up fee and no cut of your price. The customer pays a 12% service fee ($5 minimum) at checkout, so the rate you set is the rate you are paid.'
        ),
        card(
          'payments',
          'shield',
          'Secure payments, paid out to you',
          'Customers pay online when you accept a booking. The payment is held until the job is done, then paid out to your bank account through Stripe.'
        ),
        card(
          'reputation',
          'star',
          'A reputation that is yours',
          'Every completed job can earn a review on your profile, so your track record follows you from one neighbor to the next.'
        ),
      ],
    },
    {
      sectionType: 'pageHero',
      sectionId: 'become-cta',
      headingLevel: 2,
      tone: 'navy',
      titleText: 'Ready to put your skills to work?',
      descriptionText: 'Create your account and start your provider application.',
      ctaHref: '/signup',
      ctaLabel: 'Start your application',
    },
  ],
};
