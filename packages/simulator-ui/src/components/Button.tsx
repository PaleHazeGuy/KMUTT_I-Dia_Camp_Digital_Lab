import type { ComponentProps } from 'react'
import styles from './Button.module.css'

interface Props extends ComponentProps<'button'> {
  tone?: 'normal' | 'plain' | 'danger' | 'action'
}

export function Button({ tone = 'normal', className = '', ...props }: Props) {
  return <button type="button" className={`${styles.button} ${styles[tone]} ${className}`} {...props} />
}
