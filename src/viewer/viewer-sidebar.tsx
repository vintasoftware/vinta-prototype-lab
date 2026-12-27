import { useIsMobile } from '../hooks/use-is-mobile'
import type { Prototype, PrototypeVersion } from '../types'
import { cn } from '../ui'
import { ComponentsSection, type ComponentsSectionProps } from './components-section'
import { ScreenList } from './screen-list'

export interface ViewerSidebarProps {
  prototype: Prototype
  screenId: string
  variant: string
  noteCountByScreen: Map<string, number>
  onSelectScreen: (screenId: string) => void
  onSelectVariant: (variant: string) => void
  /** The versions to draw chips for, given only while All is picked. */
  chipVersions?: readonly PrototypeVersion[]
  /** Everything the components half of the rail needs, passed through as one thing. */
  components: ComponentsSectionProps
}

/**
 * The left rail: the prototype's screens, and the components of the screen on stage. On a phone it
 * is as wide as the viewer it covers.
 */
export function ViewerSidebar({
  prototype,
  screenId,
  variant,
  noteCountByScreen,
  onSelectScreen,
  onSelectVariant,
  chipVersions,
  components,
}: ViewerSidebarProps) {
  const mobile = useIsMobile()

  return (
    <div className={cn('flex shrink-0 flex-col bg-card', mobile ? 'w-full' : 'w-64 border-border border-r')}>
      <div className='max-h-[45%] shrink-0 overflow-y-auto'>
        <ScreenList
          prototype={prototype}
          screenId={screenId}
          variant={variant}
          noteCountByScreen={noteCountByScreen}
          onSelectScreen={onSelectScreen}
          onSelectVariant={onSelectVariant}
          {...(chipVersions === undefined ? {} : { chipVersions })}
        />
      </div>

      <ComponentsSection {...components} />
    </div>
  )
}
