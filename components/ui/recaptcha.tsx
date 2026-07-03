"use client"

import React, { useRef, useEffect, useLayoutEffect } from 'react'
import ReCAPTCHA from 'react-google-recaptcha'

interface ReCaptchaProps {
  onVerify: (token: string | null) => void
  onExpire?: () => void
  onError?: () => void
  onDismiss?: () => void  // challenge closed without completing — silent reset
  disabled?: boolean
  className?: string
}

export function ReCaptcha({
  onVerify, onExpire, onError, onDismiss, disabled = false, className = ""
}: ReCaptchaProps) {
  const recaptchaRef = useRef<ReCAPTCHA>(null)
  const tokenRef = useRef<string | null>(null)
  const challengeActiveRef = useRef(false)
  // Keep callbacks in refs so event listeners never go stale
  const onDismissRef = useRef(onDismiss)
  useEffect(() => { onDismissRef.current = onDismiss }, [onDismiss])

  const handleChange = (token: string | null) => {
    tokenRef.current = token
    if (token) challengeActiveRef.current = false
    onVerify(token)
  }

  const handleExpire = () => {
    tokenRef.current = null
    challengeActiveRef.current = false
    onExpire?.()
  }

  const handleError = () => {
    tokenRef.current = null
    challengeActiveRef.current = false
    onError?.()
  }

  // Reset synchronously before React removes DOM nodes — prevents reCAPTCHA's internal
  // timers from accessing null elements and throwing "Cannot read properties of null (reading 'style')"
  useLayoutEffect(() => {
    return () => {
      try { recaptchaRef.current?.reset() } catch {}
    }
  }, [])

  useEffect(() => {
    // window.blur fires when focus leaves the main window into an iframe
    // (i.e. the user clicked the reCAPTCHA checkbox / challenge opened)
    const handleBlur = () => {
      if (!tokenRef.current) {
        challengeActiveRef.current = true
      }
    }

    // document click (capture phase) fires for clicks in the MAIN document only —
    // clicks inside iframes (reCAPTCHA checkbox, puzzle grid) do NOT bubble here.
    // So this reliably detects "user clicked back in the form while challenge was open".
    const handleDocumentClick = () => {
      if (!challengeActiveRef.current || tokenRef.current) return
      // Small delay so reCAPTCHA's own postMessage callbacks can fire first
      setTimeout(() => {
        if (!tokenRef.current && recaptchaRef.current) {
          try { recaptchaRef.current.reset() } catch {}
          onDismissRef.current?.()
        }
        challengeActiveRef.current = false
      }, 50)
    }

    window.addEventListener('blur', handleBlur)
    document.addEventListener('click', handleDocumentClick, true) // capture = fires first
    return () => {
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('click', handleDocumentClick, true)
    }
  }, [])

  // Reset widget when parent disables it (e.g. during form submission)
  useEffect(() => {
    if (disabled && recaptchaRef.current) {
      recaptchaRef.current.reset()
      tokenRef.current = null
      challengeActiveRef.current = false
    }
  }, [disabled])

  return (
    <div className={className}>
      <ReCAPTCHA
        ref={recaptchaRef}
        sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || ''}
        onChange={handleChange}
        onExpired={handleExpire}
        onErrored={handleError}
        theme="light"
        size="normal"
      />
    </div>
  )
}
