import { t } from '@grafana/i18n';
import { ToolbarButton } from '@grafana/ui';

import { useAssistantDifyIframeContext } from '../assistant-dify-iframe/AssistantDifyIframeContext';

import { useAssistantDifyProxyContext } from './AssistantDifyProxyContext';

export function AssistantDifyProxyButton() {
  const { isOpen, toggleAssistant, openAssistant } = useAssistantDifyProxyContext();
  const { isOpen: isIframeOpen, closeAssistant: closeIframe } = useAssistantDifyIframeContext();

  const handleClick = () => {
    if (!isOpen && isIframeOpen) {
      closeIframe();
    }
    if (isOpen) {
      toggleAssistant();
    } else {
      openAssistant();
    }
  };

  return (
    <ToolbarButton
      icon="message"
      iconOnly
      variant={isOpen ? 'active' : 'default'}
      onClick={handleClick}
      tooltip={
        isOpen
          ? t('navigation.assistant-dify-proxy.close-tooltip', 'Close Grafana Assistant (Dify API)')
          : t('navigation.assistant-dify-proxy.open-tooltip', 'Open Grafana Assistant (Dify API + Voice)')
      }
      aria-label={
        isOpen
          ? t('navigation.assistant-dify-proxy.close-tooltip', 'Close Grafana Assistant (Dify API)')
          : t('navigation.assistant-dify-proxy.open-tooltip', 'Open Grafana Assistant (Dify API + Voice)')
      }
    />
  );
}
