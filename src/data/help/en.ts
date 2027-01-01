import type { HelpSection } from './types';

export const HELP_EN: HelpSection[] = [
  {
    id: 'start',
    icon: 'rocket',
    title: 'Getting started',
    items: [
      {
        q: 'Do I need an account?',
        a: 'Yes. All it takes is your name, date of birth and e-mail. The app has messages, videos and other people’s profiles, so we only let in people who are old enough. With an account you also keep your workouts when you change your phone.',
      },
      {
        q: 'Welcome guide',
        a: 'On first launch the app asks whether you have a coach. If not, it builds a plan for you from a few questions. You can skip it.',
      },
      {
        q: 'App tour',
        a: 'A short tour highlights the main parts of the app one by one and explains them. Start it any time by tapping “App tour” at the top of this page.',
      },
      {
        q: 'Bottom bar',
        a: 'Federation badge = Federation (competitions and news), barbell = Training, play button = Challenge of the month, cog = Settings, your photo = Profile. Tapping the icon of the section you’re already in takes you back to its start. On a computer there’s a panel on the left instead, with Friends and messages as well.',
      },
      {
        q: 'Language, units, appearance',
        a: 'Settings → Appearance and language and Training: Czech, Slovak or English, light or dark mode, kilograms or pounds, bar weight and rest time.',
      },
    ],
  },
  {
    id: 'csv',
    icon: 'newspaper',
    title: 'Federation: competitions and news',
    items: [
      {
        q: 'Competition calendar',
        a: 'Federation → Competitions → Calendar. It shows upcoming and past competitions and results of the Czech Weightlifting Federation. The colour tells you the type: red = Czech championships, blue = league, grey = other competitions. Tap a competition to open its details with attachments (regulations, start lists, results). The attachments are in Czech. For a competition you plan to attend, tap the hourglass: Federation shows how many days are left above the competitions, and you get a reminder a month before, then three, two and one week before and the day before. Tap again to undo it.',
      },
      {
        q: 'News',
        a: 'Federation → News. Articles come from vzpirani.cz, in Czech. Tap one to open the whole article.',
      },
      {
        q: 'Finding lifters and clubs',
        a: 'Type a name or a club in the field at the top. In the results you switch between Lifters and Clubs. A club profile shows the address, contacts and members who use the app.',
      },
      {
        q: 'No signal',
        a: 'If the data can’t be loaded, you’ll see the last saved version with a notice. Pull the list down to refresh it.',
      },
    ],
  },
  {
    id: 'plans',
    icon: 'calendar',
    title: 'Training plans',
    items: [
      {
        q: 'Creating a plan',
        a: 'Training → Plans → Write my own. If you already have a plan, it is New plan → Build it yourself. The wizard has 3 steps: name and length of the plan, days of the week, exercises for each day.',
      },
      {
        q: 'Sets, reps and load',
        a: 'For each exercise you set sets × reps and the load: a percentage of your max (20–150%, the app works out the kilos from your maxes), exact kilos, RPE (effort 1–10) or no load. One exercise can have several rows, e.g. 3 × 2, 75% and 2 × 1, 85%.',
      },
      {
        q: 'Weekly progression',
        a: 'You can set how many percent the plan adds every week (e.g. +2.5%). Percentage loads then go up by themselves. The plan card shows “Week 2 of 6”. After the last week nothing more is added and the app offers to pick another plan.',
      },
      {
        q: 'Activating and changing',
        a: 'Only one plan is active at a time. That’s the one you see in Training → Today. Tap a day in the plan to edit its exercises, changes are saved automatically. Name, start, duplicate, archive and “Change from next week” (the old version stays in your history) are under the three dots. To delete a plan in the Archive, tap the bin on the right. Logged workouts stay in your log.',
      },
      {
        q: 'Your own plan',
        a: 'Plans → Your own plan: answer a few questions (focus, experience, age, weight, free days, time, whether you want kilos, RPE or no weights, and notes such as having no squat rack) and the app builds a plan and explains why it looks the way it does. Beginners don’t need to know their maxes. Then tap “Start this plan” or “Customize first”. When a block ends, the app suggests new maxes and the next block. During a workout, swap an exercise with the arrows next to its name.',
      },
      {
        q: 'Plan from your coach',
        a: 'When your coach sends you a plan, it appears in Training → Today marked “From coach” and you get a notification. Your coach’s changes reach you automatically. You can delete an old plan from your coach in the Archive. Your coach can then send it again.',
      },
    ],
  },
  {
    id: 'workout',
    icon: 'barbell',
    title: 'Workout',
    items: [
      {
        q: 'Starting a workout',
        a: 'Training → Today → Start workout. Exercises and weights are filled in from your plan. Under the three dots you can edit the exercises, do a workout from another day or start a “Free workout” without a plan. If an exercise isn’t in the list, create your own right in the picker. Later you can rename it there or choose “Remove from the list”. To repeat an older workout, open it in the Log and tap “Repeat”.',
      },
      {
        q: 'Ticking off sets',
        a: 'Tap the circle on the right of a set. The set is ticked and the rest timer starts. If you miss the lift, tap the cross next to it: the set is struck through and doesn’t count towards tonnage or records. Tap again to clear it. Tap “reps × kg” to change the weight or the number of reps. The double tick icon ticks all sets of the exercise at once. “Add set” adds another one, “Remove set” removes the last one. To remove a different set, tap its weight and then “Delete”.',
      },
      {
        q: 'Rest timer',
        a: 'After you tick a set, a countdown runs at the bottom (set its length in Settings). Adjust it with −30 s / +30 s. When it ends, the whole screen turns red and says “Let’s go!”. Tap to close it. At the bottom you’ll find the next set, which you can tick right from the bar.',
      },
      {
        q: 'Warm-up',
        a: 'At the top of a workout: “Add a warm-up” inserts a checklist (it doesn’t count towards sets or tonnage). Save your own warm-ups in Tools → Warm-ups and assign them to a plan day in the plan editor. Add accessory exercises as usual with “Add exercise”.',
      },
      {
        q: 'Weight suggestions by form',
        a: 'If your recovery diary shows low readiness, the app offers to take 5% off the weights. If an exercise felt easy last time (RPE 7 or less), it offers to add 2 kg. If it was hard, it recommends keeping the weight. It’s only a suggestion, tap to use it.',
      },
      {
        q: 'Finishing a workout',
        a: 'Done → fill in effort (RPE), feeling, bodyweight and a note (all optional) → Finish workout. Only ticked sets and failed attempts are saved. Then comes a summary with your success rate in percent.',
      },
      {
        q: 'Sharing',
        a: 'After a workout or in its details tap “Share”. You get an image in Instagram story format: your success rate, tonnage and duration. If you set a personal record, you can share a record card from the workout details.',
      },
      {
        q: 'Quick log (also for past days)',
        a: 'Log → Log: tap “Add exercise”, choose the exercise and set the sets, reps and weight. If the weight changed within an exercise, use “Add another weight”. You can also type or dictate the workout, one exercise per line, e.g. “Snatch 3x2 70” or “Clean & jerk 3x1 85%” (of your max). You can change the date to an earlier day.',
      },
    ],
  },
  {
    id: 'log',
    icon: 'book',
    title: 'Log and progress',
    items: [
      {
        q: 'Log',
        a: 'Training → Log: a strip of days at the top shows when you trained. Tap a day to see just that day’s workout with all its exercises and sets. Tap the totals under the days for a short overview of every workout that week. Older weeks are below, tap one to open it. Tap a workout to open the details, where you can edit, share, repeat or delete the workout. You can change the sets as well as the name, date, duration, effort, feeling and bodyweight.',
      },
      {
        q: 'My progress',
        a: 'Log → My progress: your snatch and clean & jerk from competitions, from training and the max used for weights side by side, a chart of your maxes (the ones you entered and the heaviest weights from workouts), tonnage by week and month, and readiness from the recovery diary.',
      },
      {
        q: 'Recovery diary',
        a: 'On the “Recovery diary” card you log sleep, energy, muscle soreness, mood and any pain or injury. The app turns it into a readiness score of 0–100. We store health data only with your consent and your coach sees it only if you turn that on yourself. Delete an open day with “Delete this day”.',
      },
    ],
  },
  {
    id: 'tools',
    icon: 'construct',
    title: 'Tools',
    items: [
      {
        q: 'My maxes',
        a: 'Training → Tools → My maxes. Percentage loads are calculated from your maxes. You can enter your real maxes, or the weight you want to reach. Add more exercises with “Add exercise”.',
      },
      {
        q: 'Plate calculator',
        a: 'Enter the target weight and the bar. The app shows which plates go on each side, in IWF colours.',
      },
      {
        q: 'Sinclair points',
        a: 'Sinclair points with the current coefficients (2025–2028) for men and women.',
      },
      {
        q: 'Exporting workouts',
        a: 'Settings → Account and my data → Export training (PDF): an overview of your workouts in a file you can send to your coach or print.',
      },
    ],
  },
  {
    id: 'coach',
    icon: 'people',
    title: 'Coach and athletes',
    items: [
      {
        q: 'Turning on coach mode',
        a: 'Settings → Coach → I am a coach. An Athletes button appears in Training. Your own plans stay under the Plans button. Coach mode is free.',
      },
      {
        q: 'Inviting athletes',
        a: 'Athletes → add icon: send a link or show the QR code. The athlete confirms the invitation and decides whether the coach also sees their bodyweight and recovery diary. An athlete who is a minor can only join a coach from the same club.',
      },
      {
        q: 'Athlete overview: the Today tab',
        a: 'Who trained today, who still has a workout ahead, who missed a planned workout, who reports pain or has low readiness, and who hasn’t trained for a long time. Tap an athlete to open their log.',
      },
      {
        q: 'Plans for athletes',
        a: 'Create a plan (in percentages, kilos, RPE or without load) and tap “Send to athletes”. Pick individuals or a group. A plan in kilos is best sent to each athlete separately. Your changes to the plan reach the athletes. To make a plan for just one athlete, use “Create a new plan” on their page.',
      },
      {
        q: 'Groups, ranking, comments',
        a: 'Groups (e.g. Juniors) are chips above the list of athletes, and the “Group” button adds a new one. They make sending plans easier. Ranking sorts athletes by Sinclair and maxes. You can comment on athletes’ workouts and watch the videos they send you.',
      },
    ],
  },
  {
    id: 'social',
    icon: 'chatbubbles',
    title: 'Challenge, friends and messages',
    items: [
      {
        q: 'Challenge of the month',
        a: 'A new theme every month. Upload a video (upload button), watch other people’s videos and like them. The video with the most likes at the end of the month wins the title Lifter of the Month. Past winners are listed under Ranking. Upload only videos you have the rights to (including the music). On your own video, tap ⋯ to choose “Edit caption” or to delete the video.',
      },
      {
        q: 'Friends and messages',
        a: 'Profile → icon at the top left. Friends and messages share one list, and tapping a name starts a chat. Find lifters by name in search or with the plus icon at the top, and send a request from their profile. Messages from people who aren’t your friends arrive as requests. To delete your own message, press and hold it and choose “Delete message”. It disappears for the other person too. In chats and on a friend’s profile you can see how many minutes, hours or days ago they were last in the app. Hide your own activity in Settings → Privacy → Show my activity, but then you won’t see theirs either.',
      },
      {
        q: 'Competition history',
        a: 'Profile → Competition history → Add competition. You enter the snatch, clean and jerk, weigh-in bodyweight, date, host club, place and your club, and the total and Sinclair are calculated for you. League meets have no category. The best results of the year combine your maxes from all competitions, and there’s also your best total from a single competition. The calendar tab marks your competitions month by month, and tapping a marked day opens the competition. Switch to Year to see all 12 months at once. The progress tab has a chart with the numbers for every competition: tick the snatch, clean and jerk, total, Sinclair and bodyweight lines below it and tap the chart to pick a competition. Pinch the chart to zoom in or out, or scroll the mouse wheel while holding Ctrl (Cmd on a Mac). Your coach sees your bodyweight only with your consent. Sinclair points are shown in dark yellow under the lifts, with your weigh-in bodyweight below them. A switch under the list shows or hides them for others on your profile. For places 1 to 3 you pick a medal, in leagues only where medals are awarded (the last round of the top league and the finals of the junior and youth leagues). Pick the competition from past federation competitions (newest first) and the date, host club and place fill in by themselves, or type in any other competition. A personal record from a competition appears on your profile automatically, and if you edit or delete the competition, the previous value comes back. Your friends can open the history on your profile, nobody else can. None of them see your notes, and they see your bodyweight and Sinclair only if you show them.',
      },
      {
        q: 'Reporting and blocking',
        a: 'On a profile, message or video tap ⋯ → Report. You can block a user, and the list of blocked users is in Settings → Privacy. If your content is removed, you get a notice with the reason and can ask for a review within 6 months. All notices are in Settings → Privacy → Moderator decisions.',
      },
    ],
  },
  {
    id: 'notify',
    icon: 'notifications',
    title: 'Notifications',
    items: [
      {
        q: 'What you’ll get and how to turn it on',
        a: 'Settings → Notifications: a new plan and comments from your coach, new messages, friend requests and upcoming competitions with the hourglass turned on in the calendar. You need an account for them. On iPhone (iOS 16.4 or later) first add the app to your Home Screen: in Safari, Share → Add to Home Screen.',
      },
      {
        q: 'Workout reminder and competitions',
        nativeOnly: true,
        a: 'Settings → Notifications: a reminder on the days you train by your plan (you choose the time) and your club’s competitions.',
      },
      {
        q: 'Home screen widget',
        nativeOnly: true,
        a: 'Press and hold your phone’s home screen → add a widget → Zvedej. It shows today’s workout from your plan, your weekly streak and the days you trained this week.',
      },
      {
        q: 'Watch',
        nativeOnly: true,
        a: 'The end-of-rest notification shows up on Apple Watch and Wear OS by itself. You can tick a set or add 30 s right from the watch.',
      },
      {
        q: 'No signal',
        a: 'You can log workouts without the internet. Changes wait on your phone (you’ll see “Offline – workouts are saved on the phone”) and are sent by themselves once you’re connected.',
      },
    ],
  },
  {
    id: 'privacy',
    icon: 'shield-checkmark',
    title: 'Account and privacy',
    items: [
      {
        q: 'Who can see my profile',
        a: 'Settings → Privacy: whether your profile shows up in search. Only you see your bodyweight and Sinclair. To show them to others go to Profile → Edit profile → Show Sinclair and bodyweight to others. To hide your age and weight category, turn off Show category to others in the same place. Only you see your training records until you turn on Show training records to others there. Profiles of minors are hidden automatically.',
      },
      {
        q: 'Changing your password or e-mail',
        a: 'Settings → Account and my data → Change password or Change e-mail. For a new e-mail we send you a confirmation link, and your original address stays in use until you confirm. Reset a forgotten password on the sign-in screen.',
      },
      {
        q: 'My data',
        a: 'Settings → Account and my data → Download all my data. Delete your account and all data in Settings → Account and my data → Delete account. To be safe, the app asks for your password.',
      },
      {
        q: 'How old do I have to be?',
        a: '15 in Czechia, 16 in Slovakia and everywhere else. Younger people can’t create an account, even if their parents agree.',
      },
    ],
  },
  {
    id: 'faq',
    icon: 'help-buoy',
    title: 'Frequently asked questions',
    items: [
      {
        q: 'My plan shows strange weights',
        a: 'Percentage loads come from the maxes in Tools → My maxes. Check that your max is entered for the right exercise (e.g. the clean is calculated from the clean and jerk). If you don’t know your maxes, choose a beginner plan or a plan based on RPE.',
      },
      {
        q: 'My workout isn’t saving',
        a: 'Only ticked sets and failed attempts are saved. Without a signal the workout is stored on your phone and sent later. Don’t uninstall the app until it has been sent.',
      },
      {
        q: 'I’m not getting notifications',
        a: 'Check Settings → Notifications and the notification permission in your phone’s settings. On iPhone they only work in the app added to the Home Screen.',
      },
      {
        q: 'I found a bug / I have an idea',
        a: 'Write to us via Settings → Operator and contact. If the app crashes, the error screen has a button to send a report.',
      },
    ],
  },
];
