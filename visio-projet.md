# Projet Velxio – Plateforme collaborative de simulation électronique

## 1. Présentation du projet

Tu travailles sur un fork open source de Velxio, un simulateur électronique accessible depuis un navigateur web.

L'objectif est de faire évoluer Velxio pour en faire une véritable plateforme collaborative et multi-utilisateur, principalement destinée à l'enseignement de l'informatique, de l'électronique et de la programmation.

La plateforme devra être auto-hébergeable, notamment avec Docker, et permettre à plusieurs établissements ou groupes d'utilisateurs de travailler sur des projets électroniques individuels ou collectifs.

Velxio doit conserver ses fonctionnalités actuelles de simulation et d'édition. Il ne s'agit pas de réécrire le simulateur, mais de construire autour de celui-ci une véritable infrastructure de gestion des utilisateurs, des projets et de la collaboration.

**Important :** ce document décrit le résultat final attendu. Il ne constitue pas une autorisation de réécrire immédiatement l'application. Toute évolution devra respecter l'architecture existante autant que possible.

---

## 2. Objectifs principaux

La plateforme finale doit répondre à cinq grands objectifs :

1. Permettre à plusieurs utilisateurs de posséder leurs propres comptes.
2. Permettre à chaque utilisateur de créer et gérer ses projets personnels.
3. Permettre à plusieurs utilisateurs de collaborer sur un même projet.
4. Fournir aux enseignants des outils de gestion de classe et de suivi des travaux.
5. Permettre un hébergement autonome, sécurisé et simple à administrer.

L'application doit être utilisable entièrement depuis un navigateur web.

---

## 3. Gestion des utilisateurs et authentification

Velxio doit intégrer un véritable système d'authentification.

### Fonctionnalités attendues

- Création de comptes utilisateurs.
- Connexion et déconnexion.
- Gestion des sessions.
- Réinitialisation des mots de passe.
- Modification du profil utilisateur.
- Modification du mot de passe.
- Gestion des avatars.
- Possibilité pour un administrateur de créer, modifier, désactiver et supprimer des comptes.
- Gestion des permissions et des rôles.

### Rôles

La plateforme doit proposer au minimum les rôles suivants :

**Administrateur**
- Accès à l'ensemble de la plateforme.
- Gestion des utilisateurs.
- Gestion des enseignants et des classes.
- Accès à tous les projets.
- Gestion de la configuration générale.
- Gestion des permissions.

**Enseignant**
- Gestion de ses classes.
- Invitation et gestion des élèves.
- Création d'exercices.
- Attribution de projets.
- Consultation des projets des élèves.
- Accès aux projets collaboratifs de ses classes.
- Commentaires et corrections.
- Gestion des groupes de travail.

**Élève**
- Création de projets personnels.
- Consultation et modification de ses projets.
- Participation aux projets partagés auxquels il est autorisé à accéder.
- Création de projets collaboratifs si les permissions le permettent.
- Consultation des exercices attribués.
- Soumission de travaux.

Les permissions doivent être contrôlées côté serveur. Masquer un bouton dans l'interface ne constitue pas une protection suffisante.

---

## 4. Gestion des projets

Chaque utilisateur doit disposer d'un espace personnel contenant ses projets.

### Projets individuels

Un utilisateur doit pouvoir :
- Créer un nouveau projet.
- Donner un nom et une description à son projet.
- Modifier son projet.
- Enregistrer automatiquement ses modifications.
- Fermer puis retrouver son projet ultérieurement.
- Dupliquer un projet.
- Supprimer un projet.
- Importer un projet existant.
- Exporter un projet.
- Consulter les versions précédentes.

Les projets doivent être persistants et associés à leur propriétaire dans la base de données.

La sauvegarde doit être réalisée sur le serveur et non uniquement dans le stockage local du navigateur.

### Projets partagés

Un utilisateur doit pouvoir partager un projet avec d'autres utilisateurs.

Il doit pouvoir :
- Inviter des collaborateurs.
- Retirer des collaborateurs.
- Définir les permissions de chaque collaborateur.
- Consulter les membres ayant accès au projet.
- Définir si un projet est privé ou partagé.
- Transférer éventuellement la propriété d'un projet.

Les permissions doivent comprendre au minimum :
- Lecture seule.
- Modification.
- Administration du projet.

---

## 5. Collaboration en temps réel

C'est l'une des fonctionnalités les plus importantes du projet.

Plusieurs utilisateurs doivent pouvoir travailler simultanément sur un même projet électronique.

L'expérience recherchée doit se rapprocher de Google Docs ou de Figma.

### Collaboration sur le circuit électronique

Lorsqu'un utilisateur :
- Ajoute un composant.
- Supprime un composant.
- Déplace un composant.
- Modifie les propriétés d'un composant.
- Crée une connexion électrique.
- Supprime une connexion.
- Modifie les paramètres du circuit.

Les autres utilisateurs présents dans le projet doivent voir les modifications apparaître en temps réel.

### Présence des utilisateurs

L'interface doit indiquer :
- Les utilisateurs actuellement connectés au projet.
- Leur nom et leur avatar.
- Leur activité.
- Éventuellement la position de leur curseur.

### Gestion des conflits

Le système doit être conçu pour supporter les modifications simultanées.

Il ne faut pas simplement synchroniser l'intégralité de l'état du projet à chaque changement.

Il faudra étudier une architecture adaptée, par exemple avec Yjs ou une autre technologie CRDT, si elle est compatible avec l'architecture existante.

Les modifications doivent être synchronisées sans perte de données.

### Collaboration sur le code

L'éditeur de code doit également être collaboratif.

Plusieurs utilisateurs doivent pouvoir :
- Ouvrir le même fichier.
- Modifier le code simultanément.
- Voir les modifications des autres en direct.
- Identifier les collaborateurs présents.
- Conserver une cohérence du document.

Une intégration de Yjs avec Monaco Editor peut être étudiée.

---

## 6. Collaboration asynchrone et versions

La plateforme doit également permettre de travailler sans nécessairement être connecté simultanément.

Les utilisateurs doivent pouvoir travailler sur différentes versions d'un projet.

Fonctionnalités souhaitées :
- Historique des modifications.
- Sauvegarde de versions.
- Création de points de restauration.
- Comparaison de versions.
- Duplication et création de variantes.
- Possibilité de revenir à une version précédente.
- Fusion de modifications lorsque plusieurs personnes ont travaillé séparément.

L'objectif est de retrouver certaines possibilités offertes par Git, mais adaptées aux projets électroniques de Velxio.

---

## 7. Gestion des classes et groupes

La plateforme doit proposer une organisation pédagogique.

### Classes

Un enseignant doit pouvoir :
- Créer une classe.
- Donner un nom à la classe.
- Ajouter des élèves.
- Retirer des élèves.
- Consulter la liste des membres.
- Créer plusieurs classes.
- Gérer les permissions de la classe.

Un élève peut appartenir à plusieurs classes.

### Groupes de travail

Un enseignant doit pouvoir créer des groupes au sein d'une classe.

Chaque groupe peut :
- Posséder plusieurs élèves.
- Avoir un ou plusieurs projets communs.
- Travailler simultanément sur ses projets.
- Avoir des permissions spécifiques.

Les élèves d'un groupe ne doivent pas automatiquement avoir accès aux projets des autres groupes.

---

## 8. Gestion des exercices et des devoirs

La plateforme doit permettre aux enseignants de distribuer des travaux.

Un enseignant doit pouvoir :
- Créer un exercice.
- Ajouter un titre et une description.
- Fournir un projet de départ.
- Ajouter des consignes.
- Attribuer l'exercice à une classe ou à un groupe.
- Définir une date limite.
- Définir si le travail est individuel ou collectif.

### Rendus

Les élèves doivent pouvoir soumettre leurs travaux.

L'enseignant doit pouvoir :
- Consulter les rendus.
- Ouvrir les projets directement dans Velxio.
- Examiner les circuits et le code.
- Consulter l'historique des modifications.
- Ajouter des commentaires.
- Donner une note ou une appréciation.
- Demander une nouvelle soumission.

---

## 9. Tableau de bord

### Tableau de bord élève

Il doit présenter :
- Les projets personnels.
- Les projets partagés.
- Les projets de groupe.
- Les exercices en cours.
- Les devoirs à rendre.
- Les dernières modifications.
- Les invitations reçues.

### Tableau de bord enseignant

Il doit présenter :
- Les classes.
- Les élèves.
- Les groupes.
- Les exercices distribués.
- Les travaux rendus.
- Les travaux en attente.
- Les projets récemment modifiés.

### Tableau de bord administrateur

Il doit présenter :
- Les utilisateurs.
- Les enseignants.
- Les classes.
- Les statistiques d'utilisation.
- L'espace de stockage utilisé.
- L'état des services.

---

## 10. Conservation et sécurité des données

Les données doivent être conservées côté serveur.

L'application doit prévoir :
- Une base de données persistante.
- La sauvegarde des projets.
- La sauvegarde des comptes et des permissions.
- La restauration des données.
- Une gestion sécurisée des sessions.
- Une protection contre les accès non autorisés.
- Une validation des permissions côté backend.
- Une protection contre les modifications concurrentes incohérentes.

Les utilisateurs ne doivent jamais pouvoir accéder aux projets d'autres personnes sans autorisation explicite.

Les mots de passe ne doivent jamais être stockés en clair.

Les secrets et les clés d'authentification doivent être configurables par variables d'environnement.

---

## 11. Architecture technique et hébergement

Velxio doit rester auto-hébergeable.

L'objectif est de pouvoir déployer la plateforme sur :
- Une machine virtuelle Debian.
- Un serveur Proxmox.
- Docker ou Docker Compose.

Le déploiement doit être documenté et reproductible.

La plateforme doit prévoir :
- Une base de données adaptée, PostgreSQL pouvant être étudié.
- Une gestion des fichiers et des projets persistants.
- Une communication temps réel.
- Une configuration HTTPS via reverse proxy.
- Une procédure de sauvegarde.
- Une procédure de mise à jour.

Il faut privilégier les technologies déjà utilisées dans Velxio lorsque cela est pertinent.

---

## 12. Contraintes importantes de développement

Ces contraintes sont fondamentales.

1. Ne pas casser les fonctionnalités actuelles de Velxio.
2. Ne pas réécrire le moteur de simulation sans raison technique démontrée.
3. Conserver la compatibilité avec les formats de projets existants.
4. Ne pas supprimer de fonctionnalités existantes.
5. Éviter les dépendances inutiles.
6. Séparer proprement les données des différents utilisateurs.
7. Vérifier systématiquement les permissions côté serveur.
8. Prévoir des migrations de base de données.
9. Prévoir des tests automatisés.
10. Maintenir une documentation technique claire.

Toute modification de l'architecture existante doit être justifiée.

---

## 13. Résultat final attendu

À terme, Velxio doit devenir une plateforme accessible depuis un navigateur, dans laquelle :

- Un administrateur gère les utilisateurs et les établissements.
- Un enseignant crée ses classes et distribue des exercices.
- Un élève possède son espace personnel.
- Chaque élève peut créer ses propres projets électroniques.
- Plusieurs élèves peuvent travailler ensemble sur le même circuit.
- Plusieurs utilisateurs peuvent modifier simultanément le code.
- Les modifications sont sauvegardées automatiquement.
- Les projets peuvent être partagés, versionnés et restaurés.
- Les enseignants peuvent consulter et corriger les travaux.
- L'ensemble fonctionne sur un serveur auto-hébergé.

Le résultat doit être une plateforme pédagogique de simulation électronique collaborative, et non simplement un simulateur auquel on aurait ajouté une page de connexion.

---

## 14. Consigne initiale à l'IA

Pour commencer, ne modifie aucun fichier.

Effectue uniquement une analyse du dépôt existant.

Je veux que tu :
1. Identifies l'architecture complète du projet.
2. Identifies les technologies utilisées.
3. Repères précisément comment sont actuellement gérés les projets.
4. Repères comment sont stockés les circuits et les fichiers de code.
5. Identifies les mécanismes de sauvegarde existants.
6. Étudies la gestion de l'état côté frontend.
7. Étudies les communications entre frontend et backend.
8. Identifies les possibilités de synchronisation en temps réel déjà présentes.
9. Identifies les limites techniques du projet actuel.
10. Comparses l'architecture existante avec les fonctionnalités attendues dans ce document.

Produis ensuite un rapport technique comprenant :
- L'architecture actuelle.
- Les fonctionnalités déjà présentes.
- Les fonctionnalités manquantes.
- Les fichiers et modules qui devront probablement être modifiés.
- Les nouvelles briques techniques éventuellement nécessaires.
- Les difficultés et risques techniques.
- Une proposition d'architecture cible.
- Un plan de développement progressif.

**Ne commence aucune implémentation avant d'avoir terminé cette analyse et présenté tes conclusions.**