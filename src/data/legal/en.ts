import type { LegalDoc, LegalSection, LegalVars } from './types';

export const en = ({ op, email, reportUrl }: LegalVars): Record<LegalDoc, LegalSection[]> => ({
  privacy: [
    {
      h: 'In short',
      p: [
        'We store only what the app needs: your account, profile, training, messages and the videos you upload. There are no ads and no analytics, and we do not sell your data.',
        'You can download your data and delete your account in Settings at any time. We use the recovery diary (sleep, pain, mood) only with your explicit consent.',
      ],
    },
    {
      h: '1. Who is responsible for your data',
      p: [
        `The data controller is ${op} (“we”). For questions or requests write to ${email}.`,
        'Zvedej is not an official app of the Czech Weightlifting Federation.',
      ],
    },
    {
      h: '2. What we store',
      p: [
        'Account: e-mail, password (encrypted only, we cannot read it), first and last name, date of birth, country because of the age limit, and when you accepted the terms. An account cannot be created without these.',
        'Profile, filled in voluntarily: photo, motto, club, gender, year of birth, age group and weight category, personal records, bodyweight and visibility settings.',
        'Training: plans, logged sets, maxes, notes, workout ratings, competition history and competitions you plan to attend.',
        'Recovery diary, only if you turn it on: sleep, energy, muscle fatigue, mood, pain or injury. This is health data. Please do not write health information into workout notes, they do not have the same protection.',
        'Challenge and videos: uploaded videos and their previews, captions, likes and reports.',
        'Communication: friendships, coach connections, messages, blocks and reports. We do not read messages. The exception is a message somebody reports: the administrator handling the report will see it.',
        'Technical data: device identifier for notifications, time of last activity, language. Our providers’ servers briefly log the IP address and browser type for security.',
        'Error report, only when you tap it after the app crashes: a technical description of the error, the screen and the app version, we do not store who sent it with the report. The operator also sees totals (how many people use the app), not who they are.',
      ],
    },
    {
      h: '3. Why we use it',
      p: [
        'To run the app under the terms of use (Art. 6(1)(b) GDPR): account, profile, training, challenge, friends, coach, messages and the notifications you turn on.',
        'For security (legitimate interests, Art. 6(1)(f) GDPR): protection against bots and abuse, limits on attempts, handling reports and defending legal claims. You can object to this use.',
        'Because the law requires it (Art. 6(1)(c) GDPR): handling notices of illegal content, requests from authorities and your GDPR requests.',
        'The recovery diary only with explicit consent (Art. 9(2)(a) GDPR): it calculates how ready you are to train. Your coach sees it only if you allow it separately. You withdraw consent in the diary, which deletes the entries.',
        'No decision about you is made by a computer alone. The only automatic step is hiding a video temporarily after five different people report it; a person then reviews it.',
      ],
    },
    {
      h: '4. Age',
      p: [
        'The app is for people aged 15 and over in Czechia (Section 7 of Act No. 110/2019 Coll.) and 16 and over in Slovakia and elsewhere (Art. 8 GDPR). We check this using the country and date of birth you enter when registering. Younger people cannot create an account, even if a parent agrees.',
        'Until 18 your profile is hidden by default and only friends and your coach can message you. You can only connect with a coach from your own club.',
        'If we find that an account belongs to someone younger, we restrict or delete it.',
      ],
    },
    {
      h: '5. Who can see your data',
      p: [
        'Other signed-in users: name, photo, club, category and records if your profile is public, and the videos you enter in the challenge. They see your training records only if you allow it. Without an account no people or videos are visible in the app.',
        'A hidden profile is visible only to friends, people you send a friend request to, your coach or athletes, people you message with and the administrator.',
        'Friends also see your competition history. They see bodyweight and Sinclair only if you allow it.',
        'A coach you connect with: training diary, maxes, plans, competition results and training videos. Bodyweight and recovery only with separate consent. You end the connection in Settings → My coaches.',
        'Providers processing data for us: Supabase (database, sign-in, photos; servers in Ireland), Cloudflare (web version, videos, encrypted database backups and bot protection), GitHub (building the web version, its old address and running the backups), Resend (account confirmation and password reset e-mails) and Expo (delivering notifications in the mobile app). They may use the data only on our instructions and under a data processing agreement.',
        'When you submit a new password during sign-up, a reset or a password change, your device checks for known breaches. It sends the first five characters of the password hash to Have I Been Pwned. The service sees your IP address when you connect. It never receives your password, full hash or email address. Your device compares the results locally.',
        'A message notification contains the sender’s name and the beginning of the message and passes through Apple, Google or your browser vendor. You can turn message notifications off in Settings.',
        'We hand data to authorities only when the law requires it.',
      ],
    },
    {
      h: '6. Transfers outside the European Union',
      p: [
        'The database and photos are in Ireland. Some providers are based outside the EU (USA, Singapore) and may provide support or delivery from there. The data is then protected by standard contractual clauses or, where the provider is certified, by the European Commission’s adequacy decision (EU–US Data Privacy Framework). We send a copy of the safeguards on request.',
      ],
    },
    {
      h: '7. How long we keep it',
      p: [
        'Account and its content: until you delete the account. It then disappears from the database immediately, photo and video files usually within an hour and within 30 days at the latest. In encrypted database backups it stays for up to 30 days, then the backup is deleted.',
        'Workouts from the time when Zvedej could be used without registration: if you do not create an account for them, they are deleted automatically after 90 days without an entry.',
        'Resolved reports, notices of action and appeals: 1 year. Longer only because of an ongoing dispute or an authority.',
        'Device identifier for notifications: until you sign out, at most 180 days without use.',
        'Error report: 30 days. Record used to limit the number of attempts (which account, what action and when): at most 3 days.',
      ],
    },
    {
      h: '8. Your rights',
      p: [
        'You can ask for access, correction, erasure, restriction and portability, object, and withdraw consent at any time. Withdrawal does not affect what happened before it.',
        'The fastest way is in the app: Settings → Download all my data and Settings → Delete account. We answer e-mails within one month.',
        'You can complain to the Czech Office for Personal Data Protection, uoou.gov.cz, or to the authority where you live.',
      ],
    },
    {
      h: '9. What we store on your device',
      p: [
        'Only what the app cannot work without: sign-in, settings, the workout in progress, data for offline use and the files of the web version. The law does not require consent for this storage. We use no advertising or tracking cookies.',
        'At sign-in and on the content report form, Cloudflare Turnstile checks that you are not a robot. It evaluates technical browser data and the IP address.',
        'Signing out deletes your data from this device; it stays on the server.',
      ],
    },
    {
      h: '10. E-mails and changes',
      p: [
        'We send only necessary e-mails: registration confirmation, password reset, e-mail change and outcomes of reports. We send no marketing.',
        'If we change this text substantially, we will tell you in the app before the change takes effect.',
      ],
    },
  ],
  terms: [
    {
      h: '1. What this is',
      p: [
        `Zvedej is operated by ${op}. By registering you enter into an agreement with us on using the app under these terms. The app is free and there is nothing to pay in it.`,
        'It is for weightlifters and coaches aged 15 and over in Czechia and 16 and over in Slovakia and elsewhere. If you are younger, you may not create an account or use the app.',
        'Zvedej is not an official app of the Czech Weightlifting Federation. Competitions and news come from public feeds of vzpirani.cz with a link to the source.',
      ],
    },
    {
      h: '2. Account',
      p: [
        'Provide true information, above all your date of birth. The account is yours alone, do not share your password.',
        'You can delete the account at any time in Settings → Delete account. That ends the agreement.',
      ],
    },
    {
      h: '3. Your content',
      p: [
        'You are responsible for your videos, captions, profile and messages. Upload only what you have the rights to: mind the music and people who can be recognised and have not agreed.',
        'The content stays yours. You give us only a free, non-exclusive permission to store it, process it technically (for example make it smaller) and show it in the app to the people you share it with. The permission ends when you delete the content or the account. We will not use it in advertising or outside the app without your further consent.',
        'The Community and challenge rules apply; you find them in Settings.',
      ],
    },
    {
      h: '4. Reports, actions and appeals',
      p: [
        'You can report a video, message or user in the app and block anyone. Reports are read by a person.',
        'We may hide or delete content that breaks the rules or the law and, for serious or repeated violations, suspend the account. A video reported by five different people is hidden automatically until we review it.',
        'We tell you about any action in the app and give the reason. Within 6 months you can ask for a review in the app; a person decides. You can always go to court as well.',
        `Anyone can report illegal content without an account: ${reportUrl}, in the app Settings → Report illegal content, or by e-mail. We confirm receipt and tell you what we decided.`,
        `Point of contact for users and authorities under the Digital Services Act: ${email}.`,
      ],
    },
    {
      h: '5. What you see first',
      p: [
        'Challenge videos are shown in random order, by date or by likes; you choose the order. No video can be promoted for money.',
      ],
    },
    {
      h: '6. Health and safety',
      p: [
        'Plans, percentages and readiness are only an aid. They do not replace a coach or a doctor. If you have pain, an injury or a health condition, talk to a doctor first.',
        'Likes in the challenge are no reason to lift more than you can safely handle.',
      ],
    },
    {
      h: '7. Liability and availability',
      p: [
        'We do our best to keep the app running, but we cannot promise there will be no outages. Download important data in Settings from time to time.',
        'We are not responsible for other users’ content or for the accuracy of data taken from the federation’s website. This does not affect your statutory consumer rights or our liability for intent, gross negligence and harm to health.',
        'We may change the terms when the app or the law changes. We will tell you in the app in advance. If you do not agree, you can delete the account and download your data.',
      ],
    },
    {
      h: '8. Final provisions',
      p: [
        'Czech law applies. As a consumer you also keep the protection of the law of the country where you live. Disputes can be taken to the Czech Trade Inspection Authority, coi.gov.cz.',
      ],
    },
  ],
  rules: [
    {
      h: 'How we treat each other',
      p: [
        'We support each other. Criticising technique is fine; insults, bullying, threats and hate are not.',
        'Prohibited: anything sexual or violent, content endangering children, spam and advertising, fraud, impersonation, publishing other people’s private data and promoting doping.',
        'Upload a video with someone else in it, especially a child, only with consent; for a child, with a parent’s consent.',
      ],
    },
    {
      h: 'Lifter of the month challenge',
      p: [
        'We publish a theme on the 1st of every month. Everyone can upload one video of up to 60 seconds, and it must show you and your own lift.',
        'Others give likes; you cannot like your own video. The video with the most likes at the end of the month, Prague time, wins. In a tie, the video uploaded earlier wins.',
        'The winner gets a place in the Hall of Fame. Buying likes, fake accounts or someone else’s video mean disqualification. If it comes out later, we recalculate the winner.',
      ],
    },
    {
      h: 'Safety beats winning',
      p: [
        'Lift only weights you can safely handle, in a suitable place and with free space around the bar. Try heavy attempts with a coach or an experienced lifter.',
        'We hide a video of an attempt that clearly endangers you or others, no matter how many likes it has.',
      ],
    },
    {
      h: 'When something is wrong',
      p: [
        'Hold a message, or open the menu on a video or profile, and choose Report. You can block the person at the same time; they will not be told.',
        'If someone is in immediate danger, call 112. Children and teenagers can call the 116 111 helpline.',
      ],
    },
  ],
  deletion: [
    {
      h: 'Deleting in the app or on the web',
      p: [
        'Sign in, open Settings → Delete account and confirm with your password. It works on the phone and in the web version of Zvedej; you do not need to install anything.',
        'You can download your data first: Settings → Download all my data. Deletion cannot be undone.',
      ],
    },
    {
      h: 'If you cannot sign in',
      p: [
        `Write to ${email} from the address linked to your account with the subject “Delete account”. We will verify it is you and delete the account within one month. You can also ask us to delete only part of your data.`,
      ],
    },
    {
      h: 'What is deleted and what stays',
      p: [
        'We delete the account, profile, training, recovery diary, competitions, videos, photos, likes, messages, friendships and notifications. The database immediately, files within 30 days at the latest.',
        'Only resolved reports and the decisions about them stay for up to 1 year, for safety and possible disputes.',
      ],
    },
  ],
  contact: [
    { h: 'Operator', p: [op] },
    {
      h: 'Where to write',
      p: [
        `Help with the app and personal data: ${email}. We reply in Czech, Slovak and English, to data protection requests within one month.`,
        `The same address is the point of contact for users and for Member States’ authorities, the European Commission and the European Board for Digital Services (Art. 11 and 12 of Regulation (EU) 2022/2065).`,
        `Report illegal content without an account: ${reportUrl}.`,
      ],
    },
    {
      h: 'Supervision and complaints',
      p: [
        'Personal data: Czech Office for Personal Data Protection, uoou.gov.cz, or the authority where you live.',
        'Digital services: Czech Telecommunication Office, ctu.gov.cz.',
      ],
    },
    {
      h: 'Notice',
      p: ['Zvedej is not an official app of the Czech Weightlifting Federation.'],
    },
  ],
});
