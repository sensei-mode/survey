// Single source of truth for question options and labels.
// Used by the survey (index.html) and the analytics dashboard (dashboard.html).
window.SURVEY_SCHEMA = (() => {
  const o = (id, label) => ({ id, label });

  const challengeGroups = [
    { id: 'work', title: 'At work', items: [
      o('salary', 'Negotiating salary or a raise'),
      o('interviews', 'Job interviews'),
      o('speaking', 'Speaking up in meetings or presenting'),
      o('influencing', 'Convincing or influencing people'),
      o('networking', 'Networking'),
      o('tough_talks', 'Difficult conversations and feedback'),
    ]},
    { id: 'personal', title: 'Personal and social', items: [
      o('small_talk', 'Starting and keeping conversations going'),
      o('dating', 'Dating and romantic conversations'),
      o('friends', 'Making new friends'),
      o('feelings', 'Expressing feelings'),
      o('boundaries', 'Saying no and standing up for yourself'),
      o('conflict', 'Handling disagreements'),
      o('rejection', 'Handling rejection'),
    ]},
    { id: 'else', title: 'Other', items: [
      o('other', 'Something else'),
      o('none', 'None of these'),
    ]},
  ];

  const options = {
    q4_frequency: [
      { id: 'daily', label: 'Almost daily', short: 'Almost daily' },
      { id: 'weekly', label: 'A few times a week', short: 'Weekly' },
      { id: 'monthly', label: 'A few times a month', short: 'Monthly' },
      { id: 'rare_important', label: 'Rarely, but when it matters', short: 'Rarely, but when it matters' },
    ],
    q5_impact: [
      o('1', 'Very little'),
      o('2', 'A little'),
      o('3', 'Moderately'),
      o('4', 'A lot'),
      o('5', 'Extremely'),
    ],
    q6_tried: [
      o('professional', 'Therapist or coach'),
      o('people', 'Friends, family or a mentor'),
      o('content', 'Books, podcasts or videos'),
      o('courses', 'Courses or workshops'),
      o('self_practice', 'Practising on my own'),
      o('ai', 'ChatGPT or other AI tools'),
      o('other', 'Something else'),
      o('none', "I haven't tried anything"),
    ],
    q7_effectiveness: [
      o('very', 'Very effective'),
      o('somewhat', 'Somewhat effective'),
      o('not_particularly', 'Not very effective'),
      o('not_at_all', 'Not effective at all'),
    ],
    q8_improvement: [
      o('a_lot', 'A lot'),
      o('somewhat', 'Somewhat'),
      o('a_little', 'A little'),
      o('not_really', 'Not really'),
      o('cant_tell', "I can't tell"),
    ],
    q9_assess: [
      o('confident', 'I feel more confident or less anxious'),
      o('outcomes', 'Conversations go better than before'),
      o('feedback', 'People around me have noticed'),
      o('tracking', 'I track it (notes, recordings, exercises)'),
      o('intuition', 'Mostly gut feel'),
      o('other', 'Something else'),
    ],
    q11_assess_confidence: [
      o('very', 'Very confident'),
      o('somewhat', 'Somewhat confident'),
      o('slightly', 'Slightly confident'),
      o('not_at_all', 'Not confident'),
      o('never', "I've never tried to judge it"),
    ],
    q12_barriers: [
      o('time', 'Lack of time'),
      o('cost', 'Professional help is expensive'),
      o('where_start', "Don't know where to start"),
      o('no_practice', 'No one or nowhere to practise'),
      o('judged', 'Fear of judgement or embarrassment'),
      o('no_feedback', 'No feedback on how I’m doing'),
      o('consistency', 'Hard to stay consistent'),
      o('nothing', 'Nothing in particular'),
      o('other', 'Something else'),
    ],
    q13_spend: [
      o('none', 'No'),
      o('lt1k', 'Less than ₹1,000'),
      o('1k_5k', '₹1,000–5,000'),
      o('gt5k', 'More than ₹5,000'),
      o('pna', 'Prefer not to say'),
    ],
    q15_age: [
      o('u18', 'Under 18'),
      o('18_24', '18–24'),
      o('25_34', '25–34'),
      o('35_44', '35–44'),
      o('45p', '45 and above'),
      o('pna', 'Prefer not to say'),
    ],
    q16_gender: [
      o('male', 'Male'),
      o('female', 'Female'),
      o('nonbinary', 'Non-binary'),
      o('self', 'Prefer to self-describe'),
      o('pna', 'Prefer not to say'),
    ],
    q17_occupation: [
      o('student', 'Student'),
      o('employed', 'Working professional'),
      o('self_employed', 'Founder or self-employed'),
      o('other', 'Something else'),
    ],
  };

  const challengeLabel = {};
  const challengeGroup = {};
  challengeGroups.forEach(g => g.items.forEach(i => { challengeLabel[i.id] = i.label; challengeGroup[i.id] = g.id; }));

  return { challengeGroups, options, challengeLabel, challengeGroup };
})();
