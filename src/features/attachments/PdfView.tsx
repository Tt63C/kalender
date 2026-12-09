/** Web: the browser shows PDFs itself (iOS: PdfView.native.tsx with react-native-webview). */
import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';

export function PdfView({ uri, title }: { uri: string; title: string }) {
  return (
    <View style={styles.box}>
      {createElement('iframe', { src: uri, title, style: { border: 0, width: '100%', height: '100%' } })}
    </View>
  );
}

const styles = StyleSheet.create({ box: { flex: 1, minHeight: 480 } });
