import { useEffect } from 'react'

const CHAT_CSS_URL = 'https://cdn.jsdelivr.net/npm/@n8n/chat/dist/style.css'
const CHAT_MODULE_URL = 'https://cdn.jsdelivr.net/npm/@n8n/chat/dist/chat.bundle.es.js'
const CHAT_STATE_KEY = '__dentalFlowN8nChatState'

function ensureChatStyles() {
  if (document.querySelector(`link[href="${CHAT_CSS_URL}"]`)) return

  const stylesheet = document.createElement('link')
  stylesheet.rel = 'stylesheet'
  stylesheet.href = CHAT_CSS_URL
  stylesheet.dataset.dentalflowChatStyles = 'true'
  document.head.appendChild(stylesheet)
}

function N8nChatWidget() {
  useEffect(() => {
    const webhookUrl = import.meta.env.VITE_N8N_CHAT_WEBHOOK_URL
    if (!webhookUrl) {
      console.warn('N8N chat webhook URL is not configured.')
      return undefined
    }

    const state = window[CHAT_STATE_KEY] || { status: 'idle', token: null }
    window[CHAT_STATE_KEY] = state

    if (state.status === 'loading' || state.status === 'mounted') return undefined

    const token = Symbol('dentalflow-chat-mount')
    let cancelled = false
    state.status = 'loading'
    state.token = token
    ensureChatStyles()

    const initializeChat = async () => {
      try {
        const { createChat } = await import(/* @vite-ignore */ CHAT_MODULE_URL)
        if (cancelled || state.token !== token) return

        const target = document.querySelector('#n8n-chat')
        if (!target || target.childElementCount > 0) {
          state.status = target ? 'mounted' : 'idle'
          return
        }

        createChat({
          webhookUrl,
          target: '#n8n-chat',
          mode: 'window',
          chatInputKey: 'chatInput',
          chatSessionKey: 'sessionId',
          loadPreviousSession: false,
          showWelcomeScreen: true,
          defaultLanguage: 'es',
          enableStreaming: false,
          metadata: {
            project: 'dental-clinic-ai-automation',
            origin: 'react-landing',
            tenant_slug: 'dentalflow-demo',
          },
          initialMessages: [
            'Hola 👋',
            'Soy DentalFlow AI, el asistente virtual de la clínica. Puedo ayudarte a consultar servicios, médicos y reservar una cita.',
          ],
          i18n: {
            es: {
              title: 'DentalFlow AI 👋',
              subtitle: 'Consulta servicios, médicos y disponibilidad.',
              footer: '',
              getStarted: 'Nueva conversación',
              inputPlaceholder: 'Escribe tu mensaje...',
            },
          },
        })
        state.status = 'mounted'
      } catch (error) {
        if (!cancelled) {
          state.status = 'idle'
          console.error('Unable to initialize the n8n chat widget.', error)
        }
      }
    }

    initializeChat()

    return () => {
      cancelled = true
      if (state.token === token) {
        document.querySelector('#n8n-chat')?.replaceChildren()
        state.status = 'idle'
        state.token = null
      }
    }
  }, [])

  return <div id="n8n-chat" aria-label="DentalFlow AI chat assistant" />
}

export default N8nChatWidget
