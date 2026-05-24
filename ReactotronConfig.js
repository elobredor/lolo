/**
 * Reactotron config — sólo se carga en __DEV__.
 *
 * El import se hace desde `src/app/_layout.tsx`:
 *   if (__DEV__) require('../../ReactotronConfig');
 *
 * Android: recordá `adb reverse tcp:9090 tcp:9090` para conectar el emulador.
 *
 * Si más adelante instalás @react-native-async-storage/async-storage,
 * descomentá las dos líneas marcadas para inspeccionar AsyncStorage.
 */
// import AsyncStorage from '@react-native-async-storage/async-storage';
import { reactotronRedux } from 'reactotron-redux';
import Reactotron from 'reactotron-react-native';

const reactotron = Reactotron
	// .setAsyncStorageHandler(AsyncStorage)
	.configure({
		name: 'lolo',
	})
	.useReactNative({
		networking: {
			ignoreUrls: /symbolicate/,
		},
	})
	.use(reactotronRedux())
	.connect();

// Limpia la consola de Reactotron en cada reload.
reactotron.clear?.();

export default reactotron;
