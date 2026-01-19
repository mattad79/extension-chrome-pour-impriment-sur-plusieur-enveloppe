/**
 * ------------------------------------------------------------------
 * FREEMIUM.GS
 * Gestion des quotas et licences (Stripe)
 * Ultimate Printer V4
 * ------------------------------------------------------------------
 */

// Configuration Freemium
const TRIAL_LINES_PER_USE = 35;
const TRIAL_MAX_USES = 20;
const TRIAL_TOTAL_LINES = TRIAL_LINES_PER_USE * TRIAL_MAX_USES; // 700

// Prix (pour référence - géré par Stripe)
const PRICING = {
  solo: { annual: 24, lifetime: 74 },
  pro: { annual: 54, lifetime: 144 }
};

/**
 * Vérifie le quota restant pour l'utilisateur
 * @returns {Object} {used, remaining, isPremium, tier}
 */
function checkQuota() {
  const userProperties = PropertiesService.getUserProperties();
  const usage = JSON.parse(userProperties.getProperty('V4_USAGE') || '{"count":0,"uses":0}');
  const license = JSON.parse(userProperties.getProperty('V4_LICENSE') || '{"tier":"free","expiry":null}');
  
  // Vérifier si licence premium valide
  let isPremium = false;
  if (license.tier !== 'free') {
    if (license.lifetime) {
      isPremium = true;
    } else if (license.expiry) {
      isPremium = new Date(license.expiry) > new Date();
    }
  }
  
  return {
    used: usage.count,
    uses: usage.uses,
    remaining: isPremium ? Infinity : Math.max(0, TRIAL_TOTAL_LINES - usage.count),
    remainingUses: isPremium ? Infinity : Math.max(0, TRIAL_MAX_USES - usage.uses),
    isPremium: isPremium,
    tier: license.tier || 'free'
  };
}

/**
 * Incrémente le compteur d'usage
 * @param {number} lines - Nombre de lignes traitées
 */
function incrementUsage(lines) {
  const userProperties = PropertiesService.getUserProperties();
  const usage = JSON.parse(userProperties.getProperty('V4_USAGE') || '{"count":0,"uses":0}');
  
  usage.count += lines;
  usage.uses += 1;
  usage.lastUse = new Date().toISOString();
  
  userProperties.setProperty('V4_USAGE', JSON.stringify(usage));
  return usage;
}

/**
 * Récupère les données d'usage pour le dashboard
 */
function getUsageData() {
  const quota = checkQuota();
  const userProperties = PropertiesService.getUserProperties();
  const usage = JSON.parse(userProperties.getProperty('V4_USAGE') || '{"count":0,"uses":0}');
  
  return {
    linesUsed: usage.count,
    linesRemaining: quota.remaining,
    linesTotal: quota.isPremium ? '∞' : TRIAL_TOTAL_LINES,
    usesCount: usage.uses,
    usesRemaining: quota.remainingUses,
    usesTotal: quota.isPremium ? '∞' : TRIAL_MAX_USES,
    percentUsed: quota.isPremium ? 0 : Math.round((usage.count / TRIAL_TOTAL_LINES) * 100),
    tier: quota.tier,
    isPremium: quota.isPremium
  };
}

/**
 * Active une licence premium (appelé après paiement Stripe)
 * @param {string} tier - 'solo' ou 'pro'
 * @param {boolean} lifetime - true si licence à vie
 * @param {string} stripeCustomerId - ID client Stripe
 */
function activateLicense(tier, lifetime, stripeCustomerId) {
  const userProperties = PropertiesService.getUserProperties();
  
  const license = {
    tier: tier,
    lifetime: lifetime,
    stripeCustomerId: stripeCustomerId,
    activatedAt: new Date().toISOString(),
    expiry: lifetime ? null : calculateExpiry(1) // 1 an
  };
  
  userProperties.setProperty('V4_LICENSE', JSON.stringify(license));
  
  logAction('LICENSE_ACTIVATED', `Tier: ${tier}, Lifetime: ${lifetime}`);
  
  return { success: true, license: license };
}

/**
 * Calcule la date d'expiration
 */
function calculateExpiry(years) {
  const date = new Date();
  date.setFullYear(date.getFullYear() + years);
  return date.toISOString();
}

/**
 * Vérifie une licence via Stripe (webhook ou check manuel)
 * @param {string} email - Email de l'utilisateur
 */
function verifyStripeLicense(email) {
  const STRIPE_API_KEY = PropertiesService.getScriptProperties().getProperty('STRIPE_SECRET_KEY');
  
  if (!STRIPE_API_KEY) {
    console.warn('Stripe API Key not configured');
    return { valid: false, error: 'Stripe non configuré' };
  }
  
  try {
    // Rechercher le client par email
    const response = UrlFetchApp.fetch(
      `https://api.stripe.com/v1/customers/search?query=email:'${email}'`,
      {
        method: 'GET',
        headers: {
          'Authorization': 'Bearer ' + STRIPE_API_KEY
        }
      }
    );
    
    const data = JSON.parse(response.getContentText());
    
    if (data.data && data.data.length > 0) {
      const customer = data.data[0];
      
      // Vérifier les souscriptions actives
      const subsResponse = UrlFetchApp.fetch(
        `https://api.stripe.com/v1/subscriptions?customer=${customer.id}&status=active`,
        {
          method: 'GET',
          headers: {
            'Authorization': 'Bearer ' + STRIPE_API_KEY
          }
        }
      );
      
      const subsData = JSON.parse(subsResponse.getContentText());
      
      if (subsData.data && subsData.data.length > 0) {
        // Déterminer le tier basé sur le produit/prix
        const subscription = subsData.data[0];
        const priceId = subscription.items.data[0].price.id;
        
        const tier = determineTierFromPriceId(priceId);
        const expiry = new Date(subscription.current_period_end * 1000).toISOString();
        
        activateLicense(tier, false, customer.id);
        
        return { valid: true, tier: tier, expiry: expiry };
      }
      
      // Vérifier les paiements one-time (Lifetime)
      const paymentsResponse = UrlFetchApp.fetch(
        `https://api.stripe.com/v1/payment_intents?customer=${customer.id}`,
        {
          method: 'GET',
          headers: {
            'Authorization': 'Bearer ' + STRIPE_API_KEY
          }
        }
      );
      
      const paymentsData = JSON.parse(paymentsResponse.getContentText());
      
      for (const payment of paymentsData.data || []) {
        if (payment.status === 'succeeded') {
          // Vérifier si c'est un achat lifetime
          const amount = payment.amount / 100;
          if (amount === PRICING.solo.lifetime || amount === PRICING.pro.lifetime) {
            const tier = amount === PRICING.pro.lifetime ? 'pro' : 'solo';
            activateLicense(tier, true, customer.id);
            return { valid: true, tier: tier, lifetime: true };
          }
        }
      }
    }
    
    return { valid: false };
    
  } catch (e) {
    console.error('Stripe verification error: ' + e.message);
    return { valid: false, error: e.message };
  }
}

/**
 * Détermine le tier basé sur le Price ID Stripe
 */
function determineTierFromPriceId(priceId) {
  const PRICE_MAPPING = {
    'price_solo_annual': 'solo',
    'price_pro_annual': 'pro'
    // À configurer avec vos vrais Price IDs
  };
  
  return PRICE_MAPPING[priceId] || 'solo';
}

/**
 * Génère un lien de paiement Stripe
 * @param {string} tier - 'solo' ou 'pro'
 * @param {boolean} lifetime - true pour achat unique
 */
function getStripePaymentLink(tier, lifetime) {
  // Ces liens doivent être créés dans votre dashboard Stripe
  const PAYMENT_LINKS = {
    solo_annual: 'https://buy.stripe.com/YOUR_SOLO_ANNUAL_LINK',
    solo_lifetime: 'https://buy.stripe.com/YOUR_SOLO_LIFETIME_LINK',
    pro_annual: 'https://buy.stripe.com/YOUR_PRO_ANNUAL_LINK',
    pro_lifetime: 'https://buy.stripe.com/YOUR_PRO_LIFETIME_LINK'
  };
  
  const key = `${tier}_${lifetime ? 'lifetime' : 'annual'}`;
  return PAYMENT_LINKS[key] || PAYMENT_LINKS.solo_annual;
}

/**
 * Réinitialise le quota (pour tests uniquement)
 */
function resetQuota() {
  const userProperties = PropertiesService.getUserProperties();
  userProperties.deleteProperty('V4_USAGE');
  return { success: true, message: 'Quota réinitialisé' };
}

/**
 * Supprime la licence (pour tests uniquement)
 */
function resetLicense() {
  const userProperties = PropertiesService.getUserProperties();
  userProperties.deleteProperty('V4_LICENSE');
  return { success: true, message: 'Licence supprimée' };
}
