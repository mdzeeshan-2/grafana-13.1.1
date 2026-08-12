import { t } from '@grafana/i18n';
import { ToolbarButton } from '@grafana/ui';

import { useAssistantDifyIframeContext } from './AssistantDifyIframeContext';
import { useAssistantDifyProxyContext } from '../assistant-dify-proxy/AssistantDifyProxyContext';

export function AssistantDifyIframeButton() {
  const { isOpen, toggleAssistant, openAssistant } = useAssistantDifyIframeContext();
  const { isOpen: isProxyOpen, closeAssistant: closeProxy } = useAssistantDifyProxyContext();

  const handleClick = () => {
    if (!isOpen && isProxyOpen) {
      closeProxy();
    }
    if (isOpen) {
      toggleAssistant();
    } else {
      openAssistant();
    }
  };

  return (
    <ToolbarButton
      icon="ai-sparkle"
      iconOnly
      variant={isOpen ? 'active' : 'default'}
      onClick={handleClick}
      tooltip={
        isOpen
          ? t('navigation.assistant-dify-iframe.close-tooltip', 'Close Grafana Assistant (iframe)')
          : t('navigation.assistant-dify-iframe.open-tooltip', 'Open Grafana Assistant (iframe)')
      }
      aria-label={
        isOpen
          ? t('navigation.assistant-dify-iframe.close-tooltip', 'Close Grafana Assistant (iframe)')
          : t('navigation.assistant-dify-iframe.open-tooltip', 'Open Grafana Assistant (iframe)')
      }
    />
  );
}
