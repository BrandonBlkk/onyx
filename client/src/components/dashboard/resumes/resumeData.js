import { ArrowDownToLine, Plus } from 'lucide-react'

export const sortOptions = ['Last Updated', 'Name', 'Recently Created']

export const actionCards = [
  {
    id: 'create',
    title: 'Create a new resume',
    description: 'Start with a clean, ATS-friendly canvas and shape it for your next role.',
    icon: Plus,
    badge: 'New draft',
  },
  {
    id: 'import',
    title: 'Import an existing resume',
    description: 'Bring in a past version, then refine it with the same polished Onyx workflow.',
    icon: ArrowDownToLine,
    badge: 'Upload JSON',
  },
]
