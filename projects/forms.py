from django import forms


class ProjectCreateForm(forms.Form):
    name = forms.CharField(label='專案名稱', max_length=200, strip=True, initial='我的結構方案')
