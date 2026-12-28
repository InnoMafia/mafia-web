import { InfoHint } from '@/components/info-hint'
export function CiOption({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange?: (value: boolean) => void
}) {
  return (
    <div className="ci-option">
      <label>
        <input
          type="checkbox"
          name="ciEnabled"
          checked={onChange ? enabled : undefined}
          defaultChecked={onChange ? undefined : enabled}
          onChange={(e) => onChange?.(e.target.checked)}
        />
        Компенсация Ci
      </label>
      <InfoHint label="Как начисляется Ci">
        Мирный или шериф, убитый в первую ночь, получает до 0,4 балла, если
        назвал хотя бы одного чёрного в лучшем ходе. При победе мирных
        начисляется половина. После каждой игры Ci пересчитывается за всю
        дистанцию.
      </InfoHint>
    </div>
  )
}
