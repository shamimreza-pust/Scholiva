import express from 'express';
import * as postController from '../controllers/postController.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', auth, postController.getPosts);
router.post('/', auth, postController.createPost);
router.get('/trending', auth, postController.getTrendingHashtags);
router.get('/bookmarks', auth, postController.getBookmarks);
router.get('/:id', auth, postController.getPostById);
router.put('/:id', auth, postController.updatePost);
router.put('/:id/interact', auth, postController.interactWithPost);
router.put('/:id/share', auth, postController.sharePost);
router.put('/:id/bookmark', auth, postController.toggleBookmark);
router.post('/:id/comment', auth, postController.addComment);
router.delete('/:id/comment/:commentId', auth, postController.deleteComment);
router.delete('/:id', auth, postController.deletePost);

export default router;
