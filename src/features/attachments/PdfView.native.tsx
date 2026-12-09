/** PDF inside the app (react-native-webview 14.0.1; WKWebView renders PDFs, also local files offline). */
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { colors } from '@/shared/theme';

export function PdfView({ uri, title }: { uri: string; title: string }) {
  const folder = uri.startsWith('file://') ? uri.slice(0, uri.lastIndexOf('/') + 1) : undefined;
  return (
    <View style={styles.box} accessibilityLabel={title}>
      <WebView
        source={{ uri }}
        originWhitelist={['*']}
        allowingReadAccessToURL={folder}
        allowFileAccess
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, minHeight: 480 },
  web: { flex: 1, backgroundColor: colors.background },
});
