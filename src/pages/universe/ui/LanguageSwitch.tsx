/**
 * 한국어·영어 전환 버튼입니다. 둘 중 눌린 쪽이 지금 언어입니다.
 */
import { For } from 'solid-js'
import { LOCALES, locale, setLocale } from '@/shared/i18n'
import { cn } from '@/shared/lib'
import { t } from './i18n'
import styles from './UniversePage.module.css'

/** 한국어·영어 전환 (눌린 쪽이 지금 언어) */
export function LanguageSwitch() {
  return (
    // role="group"과 이름을 주면 화면 낭독기가 "언어, 그룹"으로 묶어 읽습니다
    <div role="group" aria-label={t('page.language')} class={styles.languages}>
      <For each={LOCALES}>
        {(value) => (
          <button
            type="button"
            // 버튼 글자가 어느 언어인지 알려 화면 낭독기가 그 언어 발음으로 읽게 합니다
            lang={value}
            // 지금 언어인 버튼이 "눌림"
            aria-pressed={locale() === value ? 'true' : 'false'}
            onClick={() => setLocale(value)}
            class={cn(styles.language, locale() === value && styles.languageOn)}
          >
            {/* 언어 이름은 번역하지 않고 그 언어로 적습니다 (영어 화면에서도 '한국어'로 보여야 찾을 수 있음) */}
            {value === 'ko' ? '한국어' : 'English'}
          </button>
        )}
      </For>
    </div>
  )
}
