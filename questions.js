// Single source of truth for question options and labels.
// Used by the survey (index.html) and the analytics dashboard (dashboard.html).
window.SURVEY_SCHEMA = (() => {
  const o = (id, label, emoji) => ({ id, label, emoji });

  const challengeGroups = [
    { id: 'work', title: 'At work', items: [
      o('salary', 'Negotiating salary or compensation', '💰'),
      o('interviews', 'Giving job interviews', '🎤'),
      o('meetings', 'Speaking confidently in meetings', '🗣️'),
      o('public_speaking', 'Public speaking and presentations', '🎙️'),
      o('influencing', 'Convincing or influencing people', '🧲'),
      o('networking', 'Networking professionally', '🤝'),
      o('difficult_convos', 'Difficult conversations with managers or colleagues', '⚡'),
      o('feedback', 'Giving or receiving critical feedback', '🔁'),
    ]},
    { id: 'personal', title: 'Personal & social', items: [
      o('strangers', 'Starting conversations with strangers', '👋'),
      o('dating', 'Dating and romantic conversations', '💘'),
      o('friends', 'Making new friends', '🫂'),
      o('engaging', 'Keeping conversations engaging', '✨'),
      o('feelings', 'Expressing feelings and emotions', '💬'),
      o('boundaries', 'Setting boundaries and saying no', '✋'),
      o('conflict', 'Handling disagreements and conflicts', '🌩️'),
      o('standing_up', 'Standing up for yourself', '🦁'),
      o('rejection', 'Handling rejection', '🥀'),
    ]},
    { id: 'else', title: 'Something else', items: [
      o('other', 'Something else (tell us)', '✏️'),
      o('none', 'None of these, honestly', '🙅'),
    ]},
  ];

  const options = {
    q4_frequency: [
      o('daily', 'Almost daily'),
      o('weekly', 'A few times a week'),
      o('monthly', 'A few times a month'),
      o('occasionally', 'Occasionally'),
      o('rare_important', 'Rarely, but in important situations'),
    ],
    q5_impact: [
      o('1', 'Very little', '😌'),
      o('2', 'Somewhat', '🙂'),
      o('3', 'Moderately', '😐'),
      o('4', 'Significantly', '😟'),
      o('5', 'Extremely', '😣'),
    ],
    q6_tried: [
      o('therapist', 'Therapist or counsellor', '🛋️'),
      o('coach', 'Professional coach', '🏋️'),
      o('mentor', 'Mentor', '🧭'),
      o('friends', 'Friends', '🍻'),
      o('family', 'Family or partner', '🏡'),
      o('colleagues', 'Colleagues', '💼'),
      o('content', 'Books, podcasts or online videos', '📚'),
      o('courses', 'Courses or workshops', '🎓'),
      o('self_practice', 'Practising conversations by myself', '🪞'),
      o('ai', 'ChatGPT or other AI tools', '🤖'),
      o('other', 'Something else', '✏️'),
      o('none', "I haven't actively tried anything", '⏸️'),
    ],
    q7_effectiveness: [
      o('very', 'Very effective'),
      o('somewhat', 'Somewhat effective'),
      o('not_particularly', 'Not particularly effective'),
      o('not_at_all', 'Not effective at all'),
    ],
    q8_improvement: [
      o('significant', 'Significant improvement'),
      o('moderate', 'Moderate improvement'),
      o('slight', 'Slight improvement'),
      o('none', 'No noticeable improvement'),
      o('worse', 'My abilities have worsened'),
      o('cant_tell', "I can't tell whether I've improved"),
    ],
    q9_assess: [
      o('confident', 'I feel more confident in real conversations', '💪'),
      o('less_anxiety', 'I feel less anxious or uncomfortable', '🌿'),
      o('handle_better', 'I handle situations better than before', '🧩'),
      o('outcomes', 'I get better outcomes', '🎯'),
      o('feedback_people', 'Friends, family or colleagues tell me', '🗨️'),
      o('feedback_pro', 'A therapist, coach or mentor tells me', '🧑‍🏫'),
      o('structured', 'Structured assessments or exercises', '📋'),
      o('tracking', 'Notes, journals or recordings', '📓'),
      o('intuition', 'Mostly gut feel', '🔮'),
      o('no_way', "I haven't found a reliable way", '🤷'),
      o('other', 'Something else', '✏️'),
    ],
    q11_assess_confidence: [
      o('extremely', 'Extremely confident'),
      o('very', 'Very confident'),
      o('somewhat', 'Somewhat confident'),
      o('slightly', 'Slightly confident'),
      o('not_at_all', 'Not at all confident'),
      o('never', "I've never tried to assess it"),
    ],
    q12_barriers: [
      o('time', 'Lack of time', '⏳'),
      o('cost', 'Professional help is expensive', '💸'),
      o('where_start', "Don't know where to start", '🧭'),
      o('no_partner', 'No one to practise with', '👤'),
      o('judged', 'Fear of being judged', '👀'),
      o('uncomfortable', 'Uncomfortable talking about it', '😶'),
      o('no_practice', 'No realistic practice opportunities', '🎭'),
      o('no_feedback', 'No personalised feedback', '📝'),
      o('consistency', 'Hard to stay consistent', '📉'),
      o('measuring', 'Hard to measure improvement', '📏'),
      o('what_to_improve', "Don't know what exactly to improve", '❓'),
      o('nothing', 'Nothing in particular', '🙌'),
      o('other', 'Something else', '✏️'),
    ],
    q13_spend: [
      o('none', 'No'),
      o('lt1k', 'Less than ₹1,000'),
      o('1k_5k', '₹1,000 – ₹5,000'),
      o('5k_20k', '₹5,000 – ₹20,000'),
      o('gt20k', 'More than ₹20,000'),
      o('pna', 'Prefer not to say'),
    ],
    interest: [
      o('no', 'Not for me'),
      o('maybe', 'Maybe'),
      o('yes', "I'd try it"),
    ],
    q15_age: [
      o('u18', 'Under 18'),
      o('18_24', '18 – 24'),
      o('25_34', '25 – 34'),
      o('35_44', '35 – 44'),
      o('45_54', '45 – 54'),
      o('55p', '55 and above'),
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
      o('between', 'Between jobs'),
      o('other', 'Something else'),
      o('pna', 'Prefer not to say'),
    ],
  };

  // Product directions we're testing (bonus question).
  const concepts = [
    { id: 'c_daily', name: 'The Daily Scenario', emoji: '🎲',
      line: 'One tricky social situation a day on Instagram. Drop your best reply — the community votes for the winner.' },
    { id: 'c_levels', name: 'Skill Levels', emoji: '🕹️',
      line: 'Bite-sized practice games for one skill at a time — saying no, asking for a raise, starting a chat. Levels, streaks, instant feedback.' },
    { id: 'c_sensei', name: 'Your Personal Sensei', emoji: '🥋',
      line: 'An AI coach that learns your real situations and builds realistic role-play “playgrounds” with twists — a gym for conversations.' },
  ];

  const challengeLabel = {};
  const challengeGroup = {};
  challengeGroups.forEach(g => g.items.forEach(i => { challengeLabel[i.id] = i.label; challengeGroup[i.id] = g.id; }));

  return { challengeGroups, options, concepts, challengeLabel, challengeGroup };
})();
