import {
  BadgeInfo,
  CloudDownload,
  Copy,
  CopyPlus,
  Download,
  Heart,
  HeartMinus,
  HeartPlus,
  Info,
  Lock,
  MoreHorizontal,
  Pencil,
  PencilLine,
  TextCursorInput,
  Trash,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react'
import { cardActionsRevealClass, getActionButtonClass } from './resumeStyles'

export const HoverSwapIcon = ({ Icon, HoverIcon }) => (
  <span className="relative h-4 w-4 shrink-0">
    <Icon className="absolute inset-0 h-4 w-4 transition-all duration-150 group-hover/item:scale-75 group-hover/item:opacity-0 group-focus-visible/item:scale-75 group-focus-visible/item:opacity-0" />
    <HoverIcon className="absolute inset-0 h-4 w-4 scale-75 opacity-0 transition-all duration-150 group-hover/item:scale-100 group-hover/item:opacity-100 group-focus-visible/item:scale-100 group-focus-visible/item:opacity-100" />
  </span>
)

export const ResumeActionMenu = ({ isDark, items, label = 'Resume actions' }) => {
  const menuClass = `invisible absolute right-0 top-9 z-30 w-36 translate-y-1 rounded-md border p-1 opacity-0 shadow-lg backdrop-blur-xl transition-all duration-200 ease-out group-hover/menu:visible group-hover/menu:translate-y-0 group-hover/menu:opacity-100 group-focus-within/menu:visible group-focus-within/menu:translate-y-0 group-focus-within/menu:opacity-100 ${
    isDark
      ? 'border-zinc-800 bg-zinc-950/95 shadow-black/30'
      : 'border-slate-200 bg-white/95 shadow-slate-200/70'
  }`
  const menuItemClass = `flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors select-none cursor-pointer ${
    isDark
      ? 'text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
  }`

  return (
    <div className="group/menu relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        className={getActionButtonClass(isDark)}
        onClick={(event) => event.stopPropagation()}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      <div role="menu" className={menuClass}>
        {items.map(({ icon, label: itemLabel, onClick, disabled, danger }) => (
          <button
            key={itemLabel}
            type="button"
            role="menuitem"
            disabled={disabled}
            className={`${menuItemClass} ${danger ? 'hover:text-red-500! hover:bg-red-100!' : ''} group/item disabled:pointer-events-none disabled:opacity-50`}
            onClick={(event) => {
              event.stopPropagation()
              onClick?.()
            }}
          >
            {icon}
            <span>{itemLabel}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

const ResumeCardActions = ({
  isDark,
  isLocked = false,
  isLocking = false,
  isFavorite = false,
  isFavoriting = false,
  isDuplicating = false,
  onFavorite,
  onEdit,
  onRename,
  onDetails,
  onDuplicate,
  onLock,
  onDelete
}) => {
  const FavoriteHoverIcon = isFavorite ? HeartMinus : HeartPlus
  const actionButtonClass = getActionButtonClass(isDark)

  const menuItems = [
    { icon: <HoverSwapIcon Icon={Pencil} HoverIcon={PencilLine} />, label: 'Edit', onClick: onEdit },
    { icon: <HoverSwapIcon Icon={Type} HoverIcon={TextCursorInput} />, label: 'Rename', onClick: onRename },
    { icon: <HoverSwapIcon Icon={Info} HoverIcon={BadgeInfo} />, label: 'Details', onClick: onDetails },
    { icon: <HoverSwapIcon Icon={Download} HoverIcon={CloudDownload} />, label: 'Download' },
    { icon: <HoverSwapIcon Icon={Copy} HoverIcon={CopyPlus} />, label: 'Make a copy', onClick: onDuplicate, disabled: isDuplicating },
    {
      icon: <HoverSwapIcon Icon={isLocked ? Lock : Unlock} HoverIcon={isLocked ? Unlock : Lock} />,
      label: isLocked ? 'Unlock' : 'Lock',
      onClick: onLock,
      disabled: isLocking,
    },
    { icon: <HoverSwapIcon Icon={Trash} HoverIcon={Trash2} />, label: 'Move to trash', onClick: onDelete, danger: true },
  ]

  return (
    <div className={cardActionsRevealClass}>
      <button
        type="button"
        aria-label={isFavorite ? 'Remove resume from favorites' : 'Favorite resume'}
        aria-pressed={isFavorite}
        title={isFavorite ? 'Remove from favorites' : 'Favorite resume'}
        disabled={isFavoriting}
        className={`${actionButtonClass} group/favorite hover:text-red-400! disabled:cursor-not-allowed disabled:opacity-60`}
        onClick={(event) => {
          event.stopPropagation()
          onFavorite?.()
        }}
      >
        <span className="relative h-4 w-4">
          <Heart
            className={`absolute inset-0 h-4 w-4 transition-all duration-150 group-hover/favorite:scale-75 group-hover/favorite:opacity-0 group-focus-visible/favorite:scale-75 group-focus-visible/favorite:opacity-0 ${
              isFavorite
                ? 'fill-red-400 text-red-400'
                : ''
            }`}
          />
          <FavoriteHoverIcon className="absolute inset-0 h-4 w-4 scale-75 opacity-0 transition-all duration-150 group-hover/favorite:scale-100 group-hover/favorite:opacity-100 group-focus-visible/favorite:scale-100 group-focus-visible/favorite:opacity-100" />
        </span>
      </button>

      <ResumeActionMenu isDark={isDark} items={menuItems} />
    </div>
  )
}

export { ResumeCardActions }
export default ResumeCardActions
