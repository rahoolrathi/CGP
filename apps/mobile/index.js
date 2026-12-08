// Background jobs are defined before anything else so a headless start can find them.
import './src/features/activity/backgroundSync';
import 'expo-router/entry';
