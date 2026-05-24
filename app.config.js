const appJson = require('./app.json');

const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

/** @type {import('expo/config').ExpoConfig} */
module.exports = {
	...appJson.expo,
	ios: {
		...appJson.expo.ios,
		config: {
			googleMapsApiKey,
		},
	},
	android: {
		...appJson.expo.android,
		config: {
			googleMaps: {
				apiKey: googleMapsApiKey,
			},
		},
	},
};
