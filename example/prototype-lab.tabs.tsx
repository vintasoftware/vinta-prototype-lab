import { definePanelTabs, type PanelTabProps } from 'vinta-prototype-lab'
import { Badge, Button } from './ui'

/**
 * An example of a project's own panel tab. It is given the whole viewer API, so it can read what is
 * on stage and drive the viewer: jump between screens, switch the viewport, open the canvas.
 */
function ControlsTab({ api }: PanelTabProps) {
  const screens = api.versionPrototype.screens.filter(screen => screen.variant === 'default')
  const variants = api.versionPrototype.screens.filter(screen => screen.id === api.screenId)

  return (
    <div className='flex flex-col gap-4 text-sm'>
      <section>
        <h2 className='font-semibold'>On stage</h2>
        <p className='mt-1 text-muted-foreground'>
          {api.prototype.doc.title} · {api.screen?.title ?? 'no screen'} · {api.viewport}
        </p>
        <div className='mt-2 flex flex-wrap gap-1'>
          {api.version !== undefined && <Badge variant='outline'>{api.version}</Badge>}
          <Badge variant='outline'>
            {api.notes.length} comment{api.notes.length === 1 ? '' : 's'}
          </Badge>
          {api.component !== undefined && <Badge variant='outline'>{api.component}</Badge>}
        </div>
      </section>

      <section>
        <h2 className='font-semibold'>Jump to a screen</h2>
        <div className='mt-2 flex flex-wrap gap-1'>
          {screens.map(screen => (
            <Button
              key={screen.id}
              size='sm'
              variant={screen.id === api.screenId ? 'default' : 'outline'}
              onClick={() => api.showScreen(screen.id)}
            >
              {screen.title}
            </Button>
          ))}
        </div>
        {variants.length > 1 && (
          <div className='mt-2 flex flex-wrap gap-1'>
            {variants.map(screen => (
              <Button
                key={screen.variant}
                size='sm'
                variant={screen.variant === api.variant ? 'secondary' : 'ghost'}
                onClick={() => api.selectVariant(screen.variant)}
              >
                {screen.variantLabel}
              </Button>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className='font-semibold'>View</h2>
        <div className='mt-2 flex flex-wrap gap-1'>
          {(['mobile', 'tablet', 'desktop'] as const).map(viewport => (
            <Button
              key={viewport}
              size='sm'
              variant={api.viewport === viewport ? 'default' : 'outline'}
              onClick={() => api.setViewport(viewport)}
            >
              {viewport}
            </Button>
          ))}
        </div>
        <div className='mt-2 flex flex-wrap gap-1'>
          <Button size='sm' variant='outline' onClick={() => api.toggle('canvas')}>
            {api.toggles.canvas ? 'Back to the stage' : 'Open the canvas'}
          </Button>
          <Button size='sm' variant='outline' onClick={() => api.toggle('notes')}>
            {api.toggles.notes ? 'Hide pins' : 'Show pins'}
          </Button>
          <Button size='sm' variant='outline' onClick={() => api.showToast(`Hello from ${api.screenId}`)}>
            Toast
          </Button>
        </div>
      </section>
    </div>
  )
}

export default definePanelTabs([{ id: 'controls', label: 'Controls', component: ControlsTab }])
