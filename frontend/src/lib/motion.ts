import type { Transition, Variants } from 'motion/react';

export const motionEase = {
  out: [0.23, 1, 0.32, 1] as const,
  soft: [0.215, 0.61, 0.355, 1] as const,
  away: [0.33, 0.17, 0.67, 0.5] as const,
  inOut: [0.77, 0, 0.175, 1] as const,
};

export const motionSpring = {
  press: { type: 'spring', stiffness: 550, damping: 30, restSpeed: 10 } satisfies Transition,
  highlight: { type: 'spring', stiffness: 500, damping: 40 } satisfies Transition,
  dialog: { type: 'spring', stiffness: 150, damping: 25 } satisfies Transition,
  toast: { type: 'spring', stiffness: 280, damping: 24 } satisfies Transition,
};

export const motionTween = {
  entrance: { duration: 0.28, ease: motionEase.out } satisfies Transition,
  disclosure: { duration: 0.35, ease: motionEase.soft } satisfies Transition,
  reflow: { duration: 0.25, ease: motionEase.soft } satisfies Transition,
  menu: { duration: 0.22, ease: motionEase.soft } satisfies Transition,
  swap: { duration: 0.15, ease: motionEase.out } satisfies Transition,
  dismiss: { duration: 0.2, ease: motionEase.away } satisfies Transition,
};

export const motionScale = {
  press: 0.97,
  choice: 0.985,
  dialog: 0.94,
  toast: 0.96,
};

export const errorShakeVariants: Variants = {
  idle: { x: 0 },
  shake: {
    x: [0, -3, 3, -2, 2, -1, 0],
    transition: { duration: 0.4, ease: 'easeInOut' },
  },
};
