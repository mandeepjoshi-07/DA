// Dynamic import to avoid SSR issues with mixpanel-browser
let mixpanel: any = null;
let mixpanelPromise: Promise<any> | null = null;

const MIXPANEL_TOKEN = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

// Lazy load mixpanel only on client side
const loadMixpanel = (): Promise<any> | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  
  if (mixpanelPromise) {
    return mixpanelPromise;
  }
  
  mixpanelPromise = import('mixpanel-browser')
    .then((module) => {
      mixpanel = module.default;
      return mixpanel;
    })
    .catch((error) => {
      console.error('Failed to load Mixpanel:', error);
      mixpanelPromise = null;
      return null;
    });
  
  return mixpanelPromise;
};

export const initMixpanel = () => {
  // Only initialize on client side
  if (typeof window === 'undefined') {
    return;
  }

  if (!MIXPANEL_TOKEN) {
    console.warn('Mixpanel token is missing! Check your .env file.');
    return;
  }

  const promise = loadMixpanel();
  if (!promise) return;

  promise
    .then((mp) => {
      if (!mp) return;
      
      mp.init(MIXPANEL_TOKEN, {
        autocapture: true,
        debug: process.env.NODE_ENV === 'development',
        track_pageview: true,
      });
    })
    .catch((error) => {
      console.error('Failed to initialize Mixpanel:', error);
    });
}

// Export mixpanel instance for tracking events
export const trackEvent = (eventName: string, properties?: Record<string, any>) => {
  if (typeof window === 'undefined') {
    return;
  }

  if (mixpanel) {
    try {
      mixpanel.track(eventName, properties);
    } catch (error) {
      console.error('Failed to track event:', error);
    }
  } else {
    // If mixpanel isn't loaded yet, queue the event
    const promise = loadMixpanel();
    if (promise) {
      promise
        .then((mp) => {
          if (mp) {
            mp.track(eventName, properties);
          }
        })
        .catch((error) => {
          console.error('Failed to track event:', error);
        });
    }
  }
}

// Export mixpanel instance for identifying users
export const identifyUser = (userId: string, properties?: Record<string, any>) => {
  if (typeof window === 'undefined') {
    return;
  }

  if (mixpanel) {
    try {
      mixpanel.identify(userId);
      if (properties) {
        mixpanel.people.set(properties);
      }
    } catch (error) {
      console.error('Failed to identify user:', error);
    }
  } else {
    // If mixpanel isn't loaded yet, queue the identification
    const promise = loadMixpanel();
    if (promise) {
      promise
        .then((mp) => {
          if (mp) {
            mp.identify(userId);
            if (properties) {
              mp.people.set(properties);
            }
          }
        })
        .catch((error) => {
          console.error('Failed to identify user:', error);
        });
    }
  }
}
