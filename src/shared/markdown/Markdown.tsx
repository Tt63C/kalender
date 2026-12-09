/** Renders the Markdown subset of parse.ts with native text (no WebView). Tasks can be ticked. */
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSize, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Check } from '@/shared/ui/icons';

import { isSafeUrl, parseMarkdown, type Block, type Inline } from './parse';

function Inlines({ inlines }: { inlines: Inline[] }) {
  return (
    <>
      {inlines.map((inline, i) => {
        if (inline.type === 'link') {
          return (
            <Text
              key={i}
              accessibilityRole="link"
              style={styles.link}
              onPress={() => {
                if (isSafeUrl(inline.url)) void Linking.openURL(inline.url);
              }}
            >
              {inline.text}
            </Text>
          );
        }
        return (
          <Text
            key={i}
            style={[
              inline.bold && styles.bold,
              inline.italic && styles.italic,
              inline.strike && styles.strike,
              inline.code && styles.code,
            ]}
          >
            {inline.text}
          </Text>
        );
      })}
    </>
  );
}

function BlockView({ block, onToggleTask }: { block: Block; onToggleTask?: (line: number) => void }) {
  switch (block.type) {
    case 'heading':
      return (
        <AppText
          variant={block.level === 1 ? 'headline' : 'title'}
          accessibilityRole="header"
          style={styles.heading}
        >
          <Inlines inlines={block.inlines} />
        </AppText>
      );
    case 'paragraph':
      return (
        <AppText>
          <Inlines inlines={block.inlines} />
        </AppText>
      );
    case 'bullet':
      return (
        <View style={[styles.listRow, { paddingLeft: block.depth * space.lg }]}>
          {block.checked === null ? (
            <AppText style={styles.marker}>•</AppText>
          ) : (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: block.checked }}
              accessibilityLabel={block.inlines.map((i) => i.text).join('')}
              disabled={onToggleTask === undefined}
              onPress={() => onToggleTask?.(block.line)}
              hitSlop={10}
              style={[styles.task, block.checked && styles.taskDone]}
            >
              {block.checked && <Check color={colors.onAccent} size={12} strokeWidth={3} />}
            </Pressable>
          )}
          <AppText style={[styles.listText, block.checked === true && styles.doneText]}>
            <Inlines inlines={block.inlines} />
          </AppText>
        </View>
      );
    case 'ordered':
      return (
        <View style={[styles.listRow, { paddingLeft: block.depth * space.lg }]}>
          <AppText variant="mono" style={styles.number}>
            {`${block.number}.`}
          </AppText>
          <AppText style={styles.listText}>
            <Inlines inlines={block.inlines} />
          </AppText>
        </View>
      );
    case 'quote':
      return (
        <View style={styles.quote}>
          <AppText muted>
            <Inlines inlines={block.inlines} />
          </AppText>
        </View>
      );
    case 'code':
      return (
        <View style={styles.codeBlock}>
          <AppText variant="mono" selectable>
            {block.text}
          </AppText>
        </View>
      );
    case 'rule':
      return <View style={styles.rule} />;
  }
}

export function Markdown({
  source,
  onToggleTask,
}: {
  source: string;
  onToggleTask?: (line: number) => void;
}) {
  const blocks = parseMarkdown(source);
  return (
    <View style={styles.container}>
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} onToggleTask={onToggleTask} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.sm },
  heading: { marginTop: space.sm },
  bold: { fontFamily: fonts.bold },
  italic: { fontStyle: 'italic' },
  strike: { textDecorationLine: 'line-through', color: colors.textMuted },
  code: { fontFamily: fonts.mono, fontSize: fontSize.mono, backgroundColor: colors.surface2 },
  link: { color: colors.accent, textDecorationLine: 'underline' },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  marker: { width: 14, color: colors.textMuted },
  number: { minWidth: 22, color: colors.textMuted, lineHeight: 22 },
  listText: { flex: 1 },
  task: {
    width: 18,
    height: 18,
    marginTop: 2,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  doneText: { color: colors.textMuted, textDecorationLine: 'line-through' },
  quote: { borderLeftWidth: 3, borderLeftColor: colors.line, paddingLeft: space.md },
  codeBlock: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface2 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: space.sm },
});
