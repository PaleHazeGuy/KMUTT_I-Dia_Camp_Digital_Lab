import type { Language } from '@digital-lab/shared'
import { useLanguage } from '@digital-lab/simulator-ui'
import type { Reason } from './classroom'

const en = {
  joinTitle: 'Join the Class',
  joinHint: 'Type your name so the staff know who you are.',
  name: 'Your Name',
  join: 'Join Class',
  hello: (name: string) => `Hi, ${name}!`,
  waitingHint: 'The class will start here soon. Please wait for the staff.',
  notYou: 'Not You?',
  slide: (number: number, of: number) => `Slide ${number} of ${of}`,
  noSlides: 'No Slides Yet',
  noSlidesHint: 'They will show up here. Please wait for the staff.',
  fileMissing: 'This picture or video did not load. Please tell the staff.',
  offline: 'No connection to the class. Your work is safe, you can keep going.',
  callStaff: 'Call Staff',
  callHint: 'Ask a staff member to come to you',
  waiting: 'Waiting…',
  waitingForStaff: 'Waiting for the staff. You can keep working.',
  coming: 'On the Way',
  comingHint: 'A staff member is on the way to you.',
  cancelCall: 'Cancel Call',
  reasons: {
    circuit: 'Help with My Circuit',
    code: 'Help with My Code',
    technical: 'Something Is Broken',
    restroom: 'Go to the Restroom',
    personal: 'Something Else',
  } satisfies Record<Reason, string>,
}

/** The simulator has its own text, in Thai too. To add Thai here, write `const th: typeof en = { ... }` and put it in. The language button then shows up on every screen. */
const TEXT: Partial<Record<Language, typeof en>> = { en }

export const hasThai = !!TEXT.th

export const useText = () => TEXT[useLanguage()] ?? en
