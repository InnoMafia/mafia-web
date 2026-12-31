import { useQueryClient } from '@tanstack/react-query'
import { Upload, ZoomIn, ZoomOut } from '@/components/icons'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { client } from '../games/game-api'

type Props = {
  scope: 'player' | 'club' | 'rating' | 'tournament' | 'sponsor1' | 'sponsor2'
  id: string
  inline?: boolean
  onLoading?: (busy: boolean) => void
}
type Position = { x: number; y: number; zoom: number }
const center = { x: 0, y: 0, zoom: 1 }
const size = 768

// Coordinates are fractions of the square crop, independent of screen size.
function bounds(photo: HTMLImageElement, pos: Position) {
  const scale = pos.zoom / Math.min(photo.naturalWidth, photo.naturalHeight)
  const width = photo.naturalWidth * scale,
    height = photo.naturalHeight * scale
  function limit(x: number, length: number) {
    const max = Math.abs(length - 1) / 2
    return Math.min(max, Math.max(-max, x))
  }
  return { width, height, x: limit(pos.x, width), y: limit(pos.y, height) }
}

function Crop({
  photo,
  inline,
  scope,
  id,
  close,
}: { photo: HTMLImageElement; close: () => void } & Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number; start: Position } | null>(null)
  const [pos, setPos] = useState(center)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const cache = useQueryClient()
  const minZoom =
    Math.min(photo.width, photo.height) / Math.max(photo.width, photo.height)
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    const ctx = preview.current!.getContext('2d')!
    const { width, height, x, y } = bounds(photo, pos)
    ctx.fillStyle = '#141820'
    ctx.fillRect(0, 0, size, size)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(
      photo,
      ((1 - width) / 2 + x) * size,
      ((1 - height) / 2 + y) * size,
      width * size,
      height * size,
    )
  }, [photo, pos])
  function move(next: Position) {
    const { x, y } = bounds(photo, next)
    setPos({ x, y, zoom: next.zoom })
  }
  async function save() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const image = preview.current!.toDataURL('image/jpeg', 0.93).split(',')[1]
      const res = await client.POST('/api/v1/images', {
        body: { scope, target: id, image },
      })
      if (!res.response.ok)
        throw Error(
          res.response.status === 403
            ? 'Недостаточно прав для изменения фото.'
            : 'Не удалось сохранить фото. Попробуйте ещё раз.',
        )
      await cache.invalidateQueries({ queryKey: ['account'] })
      close()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки')
      setBusy(false)
    }
  }
  const content = (
    <div className="dir-form">
      <h2>{inline ? 'Предпросмотр логотипа' : 'Обрезать фото'}</h2>
      <canvas
        width={size}
        height={size}
        ref={preview}
        tabIndex={0}
        aria-label="Область обрезки"
        aria-describedby="crop-help"
        onPointerDown={(ev) => {
          if (busy || !ev.isPrimary) return
          ev.currentTarget.setPointerCapture(ev.pointerId)
          drag.current = { x: ev.clientX, y: ev.clientY, start: pos }
        }}
        onPointerMove={(ev) => {
          const d = drag.current
          if (!d || !ev.currentTarget.hasPointerCapture(ev.pointerId)) return
          const side = ev.currentTarget.getBoundingClientRect().width
          move({
            ...d.start,
            x: d.start.x + (ev.clientX - d.x) / side,
            y: d.start.y + (ev.clientY - d.y) / side,
          })
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onKeyDown={(ev) => {
          const step = ev.shiftKey ? 0.1 : 0.02
          const offset = (
            {
              ArrowUp: [0, -step],
              ArrowDown: [0, step],
              ArrowLeft: [-step, 0],
              ArrowRight: [step, 0],
            } as Record<string, number[]>
          )[ev.key]
          if (!offset || busy) return
          ev.preventDefault()
          move({ ...pos, x: pos.x + offset[0], y: pos.y + offset[1] })
        }}
      />
      <small id="crop-help">
        Перетащите фото или сдвиньте стрелками на клавиатуре.
      </small>
      <div className="crop-scale">
        <ZoomOut size={18} />
        <input
          aria-label="Масштаб"
          type="range"
          min={minZoom}
          max={4}
          step="any"
          disabled={busy}
          value={pos.zoom}
          onChange={(ev) => {
            const zoom = Number(ev.target.value)
            move({
              zoom,
              x: (pos.x * zoom) / pos.zoom,
              y: (pos.y * zoom) / pos.zoom,
            })
          }}
        />
        <ZoomIn size={18} />
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="account-actions">
        <button
          type="button"
          className="dir-edit"
          disabled={busy}
          onClick={close}
        >
          Отмена
        </button>
        {!inline && (
          <Button className="app-primary" disabled={busy} onClick={save}>
            {busy ? 'Сохранение…' : 'Сохранить фото'}
          </Button>
        )}
      </div>
    </div>
  )
  if (inline) return <div className="crop-dialog">{content}</div>
  return (
    <dialog
      className="dir-dialog crop-dialog"
      ref={dialog}
      aria-label="Обрезать фото"
      onCancel={(ev) => {
        ev.preventDefault()
        if (!busy) close()
      }}
    >
      {content}
    </dialog>
  )
}

export function ImagePicker({ scope, id, inline, onLoading }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<HTMLImageElement>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const title = scope === 'player' ? 'Аватар' : 'Логотип'
  async function select(file: File) {
    setError('')
    if (file.size > 25 * 1024 * 1024) {
      setError('Выберите файл до 25 МБ.')
      return
    }
    if (
      !['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(
        file.type,
      )
    ) {
      setError('Поддерживаются JPG, PNG, WebP и AVIF.')
      return
    }
    setLoading(true)
    onLoading?.(true)
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      setPhoto(img)
    } catch {
      setError('Не удалось открыть изображение. Выберите другой файл.')
    } finally {
      URL.revokeObjectURL(url)
      setLoading(false)
      onLoading?.(false)
    }
  }
  return (
    <div>
      <button
        type="button"
        className="dir-edit"
        disabled={loading}
        onClick={() => input.current?.click()}
      >
        <Upload size={15} />
        {loading
          ? 'Загрузка…'
          : inline && !id && !photo
            ? 'Добавить логотип'
            : scope === 'player'
              ? 'Изменить аватар'
              : 'Изменить логотип'}
      </button>
      <input
        type="file"
        ref={input}
        hidden
        aria-label={title}
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={(ev) => {
          const file = ev.target.files?.[0]
          ev.target.value = ''
          if (file) void select(file)
        }}
      />
      {error && <p role="alert">{error}</p>}
      {photo && (
        <Crop
          photo={photo}
          inline={inline}
          scope={scope}
          id={id}
          close={() => setPhoto(undefined)}
        />
      )}
    </div>
  )
}
