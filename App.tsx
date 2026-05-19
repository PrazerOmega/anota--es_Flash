import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type ReadingCard = {
  id: string;
  title: string;
  category: string;
  body: string;
  favorite: boolean;
  updatedAt: string;
};

type DraftCard = {
  title: string;
  category: string;
  body: string;
};

const STORAGE_KEY = '@leitura_cards:v1';

const starterCards: ReadingCard[] = [
  {
    id: 'starter-1',
    title: 'Ideia principal do app',
    category: 'Projeto',
    body:
      'Guarde textos curtos, lembretes, resumos ou qualquer item que voce queira reler depois. Cada item vira um card simples de abrir e consultar.',
    favorite: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'starter-2',
    title: 'Exemplo de anotacao',
    category: 'Estudo',
    body:
      'Use categorias para separar assuntos: estudo, trabalho, livros, ideias, receitas ou qualquer colecao pessoal.',
    favorite: false,
    updatedAt: new Date().toISOString(),
  },
];

const emptyDraft: DraftCard = {
  title: '',
  category: '',
  body: '',
};

export default function App() {
  const [cards, setCards] = useState<ReadingCard[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftCard>(emptyDraft);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [hasLoadedCards, setHasLoadedCards] = useState(false);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todos');

  useEffect(() => {
    loadCards();
  }, []);

  useEffect(() => {
    if (hasLoadedCards) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
    }
  }, [cards, hasLoadedCards]);

  const selectedCard = cards.find((card) => card.id === selectedCardId) ?? cards[0];

  const categories = useMemo(() => {
    const uniqueCategories = Array.from(new Set(cards.map((card) => card.category).filter(Boolean)));
    return ['Todos', 'Favoritos', ...uniqueCategories];
  }, [cards]);

  const filteredCards = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return cards
      .filter((card) => {
        if (activeCategory === 'Favoritos') {
          return card.favorite;
        }

        if (activeCategory !== 'Todos') {
          return card.category === activeCategory;
        }

        return true;
      })
      .filter((card) => {
        if (!normalizedQuery) {
          return true;
        }

        const searchableText = `${card.title} ${card.category} ${card.body}`.toLowerCase();
        return searchableText.includes(normalizedQuery);
      })
      .sort((first, second) => Number(second.favorite) - Number(first.favorite));
  }, [activeCategory, cards, query]);

  async function loadCards() {
    try {
      const storedCards = await AsyncStorage.getItem(STORAGE_KEY);

      if (!storedCards) {
        setCards(starterCards);
        setSelectedCardId(starterCards[0].id);
        return;
      }

      const parsedCards = JSON.parse(storedCards) as ReadingCard[];
      setCards(parsedCards);
      setSelectedCardId(parsedCards[0]?.id ?? null);
    } catch {
      setCards(starterCards);
      setSelectedCardId(starterCards[0].id);
    } finally {
      setHasLoadedCards(true);
    }
  }

  function openNewCardEditor() {
    setEditingCardId(null);
    setDraft(emptyDraft);
    setIsEditorOpen(true);
  }

  function openEditCardEditor(card: ReadingCard) {
    setEditingCardId(card.id);
    setDraft({
      title: card.title,
      category: card.category,
      body: card.body,
    });
    setIsEditorOpen(true);
  }

  function saveDraft() {
    const title = draft.title.trim();
    const category = draft.category.trim() || 'Sem categoria';
    const body = draft.body.trim();

    if (!title || !body) {
      Alert.alert('Faltam informacoes', 'Preencha pelo menos o titulo e o conteudo do card.');
      return;
    }

    if (editingCardId) {
      setCards((currentCards) =>
        currentCards.map((card) =>
          card.id === editingCardId
            ? {
                ...card,
                title,
                category,
                body,
                updatedAt: new Date().toISOString(),
              }
            : card,
        ),
      );
      setSelectedCardId(editingCardId);
    } else {
      const newCard: ReadingCard = {
        id: `${Date.now()}`,
        title,
        category,
        body,
        favorite: false,
        updatedAt: new Date().toISOString(),
      };

      setCards((currentCards) => [newCard, ...currentCards]);
      setSelectedCardId(newCard.id);
    }

    setIsEditorOpen(false);
    setDraft(emptyDraft);
  }

  function toggleFavorite(cardId: string) {
    setCards((currentCards) =>
      currentCards.map((card) => (card.id === cardId ? { ...card, favorite: !card.favorite } : card)),
    );
  }

  function deleteCard(cardId: string) {
    Alert.alert('Apagar card?', 'Essa acao remove o item salvo deste aparelho.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () => {
          setCards((currentCards) => {
            const nextCards = currentCards.filter((card) => card.id !== cardId);
            setSelectedCardId(nextCards[0]?.id ?? null);
            return nextCards;
          });
          setIsEditorOpen(false);
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.screen}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>Meus cards</Text>
            <Text style={styles.title}>Anotações Flash</Text>
          </View>
          <Pressable style={styles.addButton} onPress={openNewCardEditor}>
            <Text style={styles.addButtonText}>+</Text>
          </Pressable>
        </View>

        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por titulo, categoria ou conteudo"
          placeholderTextColor="#8290a0"
          value={query}
          onChangeText={setQuery}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
          {categories.map((category) => (
            <Pressable
              key={category}
              style={[styles.categoryChip, activeCategory === category && styles.categoryChipActive]}
              onPress={() => setActiveCategory(category)}
            >
              <Text style={[styles.categoryText, activeCategory === category && styles.categoryTextActive]}>
                {category}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {selectedCard ? (
          <View style={styles.readerCard}>
            <View style={styles.readerTopRow}>
              <Text style={styles.readerCategory}>{selectedCard.category}</Text>
              <Pressable style={styles.favoriteButton} onPress={() => toggleFavorite(selectedCard.id)}>
                <Text style={styles.favoriteButtonText}>{selectedCard.favorite ? 'Favorito' : 'Favoritar'}</Text>
              </Pressable>
            </View>
            <Text style={styles.readerTitle}>{selectedCard.title}</Text>
            <Text style={styles.readerBody}>{selectedCard.body}</Text>
            <View style={styles.readerActions}>
              <Pressable style={styles.secondaryButton} onPress={() => openEditCardEditor(selectedCard)}>
                <Text style={styles.secondaryButtonText}>Editar</Text>
              </Pressable>
              <Pressable style={styles.dangerButton} onPress={() => deleteCard(selectedCard.id)}>
                <Text style={styles.dangerButtonText}>Apagar</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Nenhum card salvo ainda</Text>
            <Text style={styles.emptyText}>Crie o primeiro item para consultar quando quiser.</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Biblioteca</Text>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.cardList}>
          {filteredCards.map((card) => (
            <Pressable
              key={card.id}
              style={[styles.listCard, selectedCardId === card.id && styles.listCardActive]}
              onPress={() => setSelectedCardId(card.id)}
            >
              <View style={styles.listCardTopRow}>
                <Text style={styles.listCardCategory}>{card.category}</Text>
                {card.favorite ? <Text style={styles.listCardFavorite}>Favorito</Text> : null}
              </View>
              <Text style={styles.listCardTitle}>{card.title}</Text>
              <Text numberOfLines={2} style={styles.listCardPreview}>
                {card.body}
              </Text>
            </Pressable>
          ))}
          {filteredCards.length === 0 ? (
            <Text style={styles.noResults}>Nada encontrado para esse filtro.</Text>
          ) : null}
        </ScrollView>
      </View>

      <Modal visible={isEditorOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalSafeArea}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalKeyboardView}
          >
            <ScrollView contentContainerStyle={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.kickerDark}>{editingCardId ? 'Editar' : 'Novo card'}</Text>
                  <Text style={styles.modalTitle}>Informacoes do item</Text>
                </View>
                <Pressable style={styles.closeButton} onPress={() => setIsEditorOpen(false)}>
                  <Text style={styles.closeButtonText}>Fechar</Text>
                </Pressable>
              </View>

              <Text style={styles.inputLabel}>Titulo</Text>
              <TextInput
                style={styles.editorInput}
                value={draft.title}
                onChangeText={(title) => setDraft((currentDraft) => ({ ...currentDraft, title }))}
                placeholder="Ex.: Resumo do livro"
                placeholderTextColor="#8f98a3"
              />

              <Text style={styles.inputLabel}>Categoria</Text>
              <TextInput
                style={styles.editorInput}
                value={draft.category}
                onChangeText={(category) => setDraft((currentDraft) => ({ ...currentDraft, category }))}
                placeholder="Ex.: Estudo, Trabalho, Ideias"
                placeholderTextColor="#8f98a3"
              />

              <Text style={styles.inputLabel}>Conteudo</Text>
              <TextInput
                style={[styles.editorInput, styles.editorTextarea]}
                value={draft.body}
                onChangeText={(body) => setDraft((currentDraft) => ({ ...currentDraft, body }))}
                placeholder="Escreva aqui o texto que voce quer guardar."
                placeholderTextColor="#8f98a3"
                multiline
                textAlignVertical="top"
              />

              <Pressable style={styles.saveButton} onPress={saveDraft}>
                <Text style={styles.saveButtonText}>Salvar card</Text>
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#111827',
  },
  screen: {
    flex: 1,
    backgroundColor: '#111827',
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  kicker: {
    color: '#8bd3dd',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    color: '#f8fafc',
    fontSize: 32,
    fontWeight: '800',
    marginTop: 4,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: '#f97316',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  addButtonText: {
    color: '#fff7ed',
    fontSize: 30,
    lineHeight: 34,
  },
  searchInput: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    color: '#111827',
    fontSize: 15,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  categoryList: {
    gap: 8,
    paddingBottom: 18,
  },
  categoryChip: {
    backgroundColor: '#233044',
    borderRadius: 8,
    height: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  categoryChipActive: {
    backgroundColor: '#8bd3dd',
  },
  categoryText: {
    color: '#d6e4f0',
    fontSize: 14,
    fontWeight: '700',
  },
  categoryTextActive: {
    color: '#102027',
  },
  readerCard: {
    backgroundColor: '#fff7ed',
    borderRadius: 8,
    marginBottom: 20,
    padding: 18,
  },
  readerTopRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  readerCategory: {
    color: '#9a3412',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  favoriteButton: {
    backgroundColor: '#111827',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  favoriteButtonText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '800',
  },
  readerTitle: {
    color: '#111827',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
  },
  readerBody: {
    color: '#374151',
    fontSize: 16,
    lineHeight: 24,
  },
  readerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  secondaryButton: {
    backgroundColor: '#d9f99d',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  secondaryButtonText: {
    color: '#365314',
    fontWeight: '800',
  },
  dangerButton: {
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dangerButtonText: {
    color: '#991b1b',
    fontWeight: '800',
  },
  emptyState: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    marginBottom: 20,
    padding: 18,
  },
  emptyTitle: {
    color: '#111827',
    fontSize: 20,
    fontWeight: '800',
  },
  emptyText: {
    color: '#4b5563',
    fontSize: 15,
    marginTop: 6,
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  cardList: {
    gap: 10,
    paddingBottom: 26,
  },
  listCard: {
    backgroundColor: '#f8fafc',
    borderColor: 'transparent',
    borderRadius: 8,
    borderWidth: 2,
    padding: 14,
  },
  listCardActive: {
    borderColor: '#8bd3dd',
  },
  listCardTopRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  listCardCategory: {
    color: '#0f766e',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  listCardFavorite: {
    color: '#f97316',
    fontSize: 12,
    fontWeight: '800',
  },
  listCardTitle: {
    color: '#111827',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },
  listCardPreview: {
    color: '#4b5563',
    fontSize: 14,
    lineHeight: 20,
  },
  noResults: {
    color: '#d6e4f0',
    fontSize: 15,
    marginTop: 16,
    textAlign: 'center',
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  modalKeyboardView: {
    flex: 1,
  },
  modalContent: {
    padding: 20,
    paddingBottom: 42,
  },
  modalHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  kickerDark: {
    color: '#0f766e',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  modalTitle: {
    color: '#111827',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 4,
  },
  closeButton: {
    backgroundColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  closeButtonText: {
    color: '#111827',
    fontWeight: '800',
  },
  inputLabel: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
    marginTop: 12,
  },
  editorInput: {
    backgroundColor: '#fff',
    borderColor: '#d1d5db',
    borderRadius: 8,
    borderWidth: 1,
    color: '#111827',
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  editorTextarea: {
    minHeight: 180,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#0f766e',
    borderRadius: 8,
    marginTop: 22,
    paddingVertical: 15,
  },
  saveButtonText: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
  },
});
