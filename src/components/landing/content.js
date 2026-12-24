// Restored from the approved 2026-12-19 preview. These are labeled examples,
// never live project activity or customer testimonials.
export const WALKTHROUGH = [
  { id: 'changes', label: 'What changed', title: 'What changed?',
    description: 'Read the update in ordinary words before you decide what to do next.',
    rows: [['Added item reservations', 'Neighbors can now reserve an item before pickup.'], ['Updated pickup instructions', 'The project now explains where to meet.']] },
  { id: 'versions', label: 'Save Points', title: 'Save Points',
    description: 'Keep a version you can come back to if an update doesn’t work out.',
    rows: [['Item reservations', 'Latest saved version'], ['First working version', 'Earlier version']] },
  { id: 'handoff', label: 'Continue with AI', title: 'Continue with AI',
    description: 'Bring the project context into the AI tool you already use.',
    rows: [['Where you left off', 'Item reservations are ready to review.'], ['What should stay the same', 'Keep the pickup instructions and the existing item list.']] },
]
export const FEATURES = [
  { icon: 'file', name: 'Make changes you can understand', text: 'See the files and changes behind an update without learning developer terminology.', example: 0, detail: 'A proposed edit can add a reservation button and change pickup instructions. Yourkly gives you a place to read through both.' },
  { icon: 'history', name: 'Keep a version you can return to', text: 'Save your work at a point you recognize, then go back to an earlier version when you need to.', example: 1, detail: 'Before trying a new layout, keep the last version that worked as a Save Point.' },
  { icon: 'handoff', name: 'Switch tools without starting over', text: 'Bring your project context and instructions when handing an update to another AI.', example: 2, detail: 'When you open another AI tool, bring the project goal, what you were doing, and what should stay the same.' },
]
export const EXAMPLE_STORIES = [
  { label: 'Example · continuing a project', title: 'Pick up the neighborhood swap where you left off.', text: 'Open the project and check the last update. You can see that reservations were added and pickup instructions changed before choosing what to do next.' },
  { label: 'Example · keeping a working copy', title: 'Keep the working version of a resource guide.', text: 'Make a Save Point before reorganizing the guide. If the new version is harder to use, go back to the version you know.' },
  { label: 'Example · switching AI tools', title: 'Hand off a newsletter site without re-explaining it.', text: 'Carry over what you’re building and what should stay the same. You can continue in another tool without losing the original context.' },
]
export const ENTRY_OPTIONS = [
  { name: 'Start with Yourkly', text: 'Start without a GitHub account. Your work stays in this browser on this device unless you export it.' },
  { name: 'Connect an existing project', text: 'Keep your project in GitHub. Yourkly gives you a plain-language view of its files and history.' },
]
