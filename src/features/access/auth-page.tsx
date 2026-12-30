import { AliasInput } from '@/components/alias-input'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, ChevronRight, Eye, EyeOff } from '@/components/icons'
import { Brand } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { client } from '../games/game-api'
import './auth-page.css'

function PasswordField({ register }: { register: boolean }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="auth-field">
      <label htmlFor="auth-password">Пароль</label>
      <div className="auth-password">
        <input
          id="auth-password"
          type={visible ? 'text' : 'password'}
          name="password"
          required
          minLength={10}
          maxLength={128}
          placeholder={register ? 'Минимум 10 символов' : 'Введите пароль'}
          autoComplete={register ? 'new-password' : 'current-password'}
        />
        <button
          type="button"
          aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
          onClick={() => setVisible(!visible)}
        >
          {visible ? (
            <EyeOff size={19} aria-hidden />
          ) : (
            <Eye size={19} aria-hidden />
          )}
        </button>
      </div>
    </div>
  )
}

export function AuthPage() {
  const register = window.location.pathname === '/register'
  const params = new URLSearchParams(location.search)
  const club = params.get('club')
  const shop = params.get('from') === 'shop'
  const joinClub = club && /^[a-z0-9_]{3,24}$/.test(club) ? club : ''
  const [profile, setProfile] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const email = useRef<HTMLInputElement>(null)
  const nick = useRef<HTMLInputElement>(null)
  const moving = useRef(false)

  useEffect(() => {
    if (moving.current) {
      moving.current = false
      const field = profile ? nick : email
      field.current?.focus()
    }
  }, [profile])

  function changeStep(next: boolean) {
    moving.current = true
    setError('')
    setProfile(next)
  }

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    if (busy) return
    if (register && !profile) {
      changeStep(true)
      return
    }
    const f = new FormData(ev.currentTarget)
    const value = (k: string) => String(f.get(k) ?? '')
    setBusy(true)
    setError('')
    try {
      const result = await client.POST('/api/v1/auth', {
        body: {
          action: register ? 'register' : 'login',
          email: value('email'),
          password: value('password'),
          alias: value('alias'),
          name: value('name'),
          setup: value('setup'),
        },
      })
      if (!result.response.ok) {
        setError(result.error?.message ?? 'Проверьте данные')
        setBusy(false)
        return
      }
      window.location.assign(
        joinClub
          ? '/clubs/' + joinClub
          : shop
            ? '/shop'
            : register
              ? '/players/' + value('alias').toLowerCase()
              : '/',
      )
    } catch {
      setBusy(false)
      setError('Не удалось связаться с сервером')
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="auth-heading">
        <div className="auth-poster" data-art={register ? 'players' : 'clubs'}>
          <Brand />
        </div>
        <form className="auth-form" onSubmit={submit} aria-busy={busy}>
          <h1 id="auth-heading">{register ? 'Регистрация' : 'Вход'}</h1>
          {register && (
            <div
              className="auth-steps"
              role="group"
              aria-label="Шаги регистрации"
            >
              <button
                type="button"
                aria-current={!profile ? 'step' : undefined}
                disabled={busy}
                onClick={() => {
                  if (profile) changeStep(false)
                }}
              >
                <span>1</span>Аккаунт
              </button>
              <button
                type="button"
                aria-current={profile ? 'step' : undefined}
                disabled={busy}
                onClick={(ev) => {
                  if (!profile) ev.currentTarget.form?.requestSubmit()
                }}
              >
                <span>2</span>Профиль
              </button>
            </div>
          )}
          <fieldset hidden={profile} disabled={busy}>
            <label className="auth-field">
              Электронная почта
              <input
                ref={email}
                type="email"
                name="email"
                required
                autoComplete="email"
                maxLength={254}
                placeholder="name@example.com"
              />
            </label>
            <PasswordField register={register} />
          </fieldset>
          {register && (
            <fieldset hidden={!profile} disabled={!profile || busy}>
              <label className="auth-field">
                Ник
                <input
                  ref={nick}
                  required
                  name="name"
                  autoComplete="nickname"
                  maxLength={40}
                  placeholder="Ваш ник"
                />
              </label>
              <label className="auth-field">
                Алиас
                <AliasInput aria-describedby="alias-hint" />
              </label>
              <small id="alias-hint">3–24 символа, латиница, цифры и _</small>
              <details>
                <summary>
                  <ChevronRight size={14} aria-hidden />
                  Настройка первого администратора
                </summary>
                <label className="auth-field">
                  Код установки
                  <input name="setup" type="password" autoComplete="off" />
                </label>
              </details>
            </fieldset>
          )}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" className="app-primary" disabled={busy}>
            {register ? (profile ? 'Создать аккаунт' : 'Далее') : 'Войти'}
            <ArrowRight size={19} aria-hidden />
          </Button>
          <p className="auth-switch">
            {register ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
            <a
              href={
                (register ? '/login' : '/register') +
                (joinClub ? '?club=' + joinClub : shop ? '?from=shop' : '')
              }
            >
              {register ? 'Войти' : 'Зарегистрироваться'}
            </a>
          </p>
        </form>
      </section>
    </main>
  )
}
