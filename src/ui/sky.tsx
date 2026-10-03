import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { tideSky } from '../theme';

/** Dusk sky over calm water. Darkened on purpose so white text keeps contrast anywhere on screen. */
export function SkyBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={tideSky.colors} locations={tideSky.stops} style={StyleSheet.absoluteFill} />
      {/* soft horizon glow */}
      <LinearGradient
        colors={['rgba(255,190,160,0)', 'rgba(255,190,160,0.14)', 'rgba(255,190,160,0)']}
        style={{ position: 'absolute', left: 0, right: 0, top: '48%', height: '16%' }}
      />
      {/* faint water lines */}
      {Array.from({ length: 14 }, (_, i) => (
        <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: `${58 + i * 2.6}%`, height: 1, backgroundColor: 'rgba(255,255,255,0.045)' }} />
      ))}
    </View>
  );
}

/** Canvas: true black with a faint golden wash from above and a cool lift at the bottom. */
export function PocketBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={['rgba(255,194,26,0.10)', 'rgba(255,194,26,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 320 }} />
      <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.025)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 240 }} />
    </View>
  );
}
