/**
 * Destination search with Mapbox Geocoding autocomplete.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  FlatList,
  ActivityIndicator,
} from 'react-native';

import { searchAddress, type GeocodeFeature } from '../../services/mapbox';
import { RIDER_BLUE, TEXT_PRIMARY } from '../../theme/colors';

const DEBOUNCE_MS = 300;

export interface DestinationSearchProps {
  /** User's current location for proximity bias */
  userLocation: { lat: number; lon: number } | null;
  /** Called when user selects a destination (or null when cleared) */
  onSelect: (feature: GeocodeFeature | null) => void;
  /** Current selected value (for display/clear) */
  selectedAddress?: string | null;
  placeholder?: string;
}

export function DestinationSearch({
  userLocation,
  onSelect,
  selectedAddress,
  placeholder = 'Enter destination',
}: DestinationSearchProps): React.JSX.Element {
  const [query, setQuery] = useState(selectedAddress ?? '');

  useEffect(() => {
    setQuery(selectedAddress ?? '');
  }, [selectedAddress]);
  const [results, setResults] = useState<GeocodeFeature[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const performSearch = useCallback(
    async (q: string) => {
      if (!q.trim()) {
        setResults([]);
        return;
      }
      setIsSearching(true);
      const proximity = userLocation ? { lon: userLocation.lon, lat: userLocation.lat } : undefined;
      const features = await searchAddress(q, proximity);
      setResults(features);
      setIsSearching(false);
    },
    [userLocation]
  );

  useEffect(() => {
    // Debounce search
    const timer = setTimeout(() => {
      performSearch(query);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, performSearch]);

  const handleSelect = (feature: GeocodeFeature): void => {
    setQuery(feature.place_name);
    setResults([]);
    setIsFocused(false);
    onSelect(feature);
  };

  const handleClear = (): void => {
    setQuery('');
    setResults([]);
    onSelect(null);
  };

  const showSuggestions = isFocused && (query.length > 1 || results.length > 0);

  return (
    <View style={styles.container}>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor="#757575"
          value={query}
          onChangeText={setQuery}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setTimeout(() => setIsFocused(false), 200)}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={handleClear} style={styles.clearBtn}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>
      {isSearching && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={RIDER_BLUE} />
          <Text style={styles.loadingText}>Searching...</Text>
        </View>
      )}
      {showSuggestions && results.length > 0 && (
        <View style={styles.suggestions}>
          <FlatList
            data={results}
            keyExtractor={item => item.id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.suggestionItem} onPress={() => handleSelect(item)}>
                <Text style={styles.suggestionText} numberOfLines={2}>
                  {item.place_name}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  input: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: TEXT_PRIMARY,
  },
  clearBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginLeft: 8,
  },
  clearText: {
    fontSize: 14,
    color: RIDER_BLUE,
    fontWeight: '600',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#757575',
  },
  suggestions: {
    marginTop: 8,
    maxHeight: 200,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    overflow: 'hidden',
  },
  suggestionItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  suggestionText: {
    fontSize: 14,
    color: TEXT_PRIMARY,
  },
});
