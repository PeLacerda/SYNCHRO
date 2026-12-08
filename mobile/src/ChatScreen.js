// Conversa privada com um participante. Busca mensagens novas a cada 3 segundos.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, Image, KeyboardAvoidingView, Text, View } from 'react-native';
import { api } from './api';
import { Button, ErrorText, Field, Muted, Title } from './ui';
import { colors } from './theme';

const hora = (utc) => new Date(utc.replace(' ', 'T') + 'Z').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export default function ChatScreen({ spaceId, user, person, onBack }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lastId = useRef(0);
  const path = `/spaces/${spaceId}/messages/${person.id}`;

  const load = useCallback(async () => {
    try {
      const rows = await api('GET', `${path}?after=${lastId.current}`);
      setError('');
      if (!rows.length) return;
      lastId.current = Math.max(lastId.current, rows[rows.length - 1].id);
      setMessages((old) => [...old, ...rows.filter((m) => !old.some((o) => o.id === m.id))].sort((a, b) => a.id - b.id));
    } catch (e) { setError(e.message); }
  }, [path]);

  useEffect(() => {
    let timer; let active = true;
    const poll = async () => { await load(); if (active) timer = setTimeout(poll, 3000); };
    poll();
    return () => { active = false; clearTimeout(timer); };
  }, [load]);

  // botão "voltar" do Android fecha só a conversa
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onBack(); return true; });
    return () => sub.remove();
  }, [onBack]);

  async function send() {
    if (!text.trim()) return;
    setBusy(true);
    try { await api('POST', path, { body: text }); setText(''); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, paddingTop: 44, paddingHorizontal: 16, paddingBottom: 24 }}>
      <Button kind="ghost" title="← Voltar" onPress={onBack} />
      <Title>{person.name}</Title>
      <FlatList
        inverted={messages.length > 0}
        data={[...messages].reverse()}
        keyExtractor={(m) => String(m.id)}
        ListEmptyComponent={<View><Image source={require('../assets/ui/gato.png')} resizeMode="contain" style={{ width: '100%', height: 120, marginBottom: 6 }} /><Muted style={{ textAlign: 'center' }}>Nenhuma mensagem ainda. Diga oi!</Muted></View>}
        renderItem={({ item }) => {
          const mine = item.sender_id === user.id;
          return (
            <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', backgroundColor: mine ? colors.lavender : colors.surface, borderRadius: 14, padding: 10, marginBottom: 8 }}>
              <Text style={{ color: mine ? colors.onPrimary : colors.text, fontSize: 16 }}>{item.body}</Text>
              <Text style={{ color: mine ? colors.onPrimary : colors.muted, fontSize: 11, textAlign: 'right' }}>{hora(item.created_at)}</Text>
            </View>
          );
        }}
      />
      <ErrorText>{error}</ErrorText>
      <Field placeholder="Mensagem" value={text} onChangeText={setText} multiline maxLength={1000} style={{ maxHeight: 110 }} />
      <Button title="Enviar" onPress={send} disabled={busy} />
    </KeyboardAvoidingView>
  );
}
