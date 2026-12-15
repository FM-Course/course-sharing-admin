<template>
  <n-tree
    :data="treeData"
    :node-props="nodeProps"
    block-line
    selectable
    @update:selected-keys="handleSelect"
  />
</template>

<script setup>
import { computed } from 'vue';
import { NTree } from 'naive-ui';

const props = defineProps({
  nodes: { type: Array, default: () => [] },
});

const emit = defineEmits(['select', 'contextmenu']);

function buildTreeData(nodes) {
  return nodes.map(node => ({
    key: node.path || node.name,
    label: node.name,
    isLeaf: node.type === 'file',
    children: node.type === 'directory' ? buildTreeData(node.children || []) : undefined,
  }));
}

const treeData = computed(() => buildTreeData(props.nodes));

function nodeProps({ option }) {
  return {
    onContextmenu(e) {
      e.preventDefault();
      emit('contextmenu', { key: option.key, name: option.label, isLeaf: option.isLeaf });
    },
    onClick() {
      emit('select', { key: option.key, name: option.label, isLeaf: option.isLeaf });
    },
  };
}

function handleSelect(keys) {
  if (keys.length > 0) {
    const key = keys[0];
    const find = (nodes) => {
      for (const n of nodes) {
        if ((n.path || n.name) === key) return n;
        if (n.children) {
          const found = find(n.children);
          if (found) return found;
        }
      }
      return null;
    };
    emit('select', find(props.nodes) || { key });
  }
}
</script>
